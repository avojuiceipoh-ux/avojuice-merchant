/**
 * PrinterManager — 多蓝牙打印机连接管理
 *
 * 前台收据机 + 后厨制作单机，可以同时连接、独立打印。
 * Android Classic 蓝牙：connect 必须串行，write 可以并行。
 */

import RNBluetoothClassic, {
  BluetoothDevice,
  BluetoothEventSubscription,
} from 'react-native-bluetooth-classic';
import { Platform, PermissionsAndroid } from 'react-native';

export type PrinterRole = 'cashier' | 'kitchen';

export interface PrinterConfig {
  role: PrinterRole;
  device_address: string;
  device_name: string;
  width_mm: 58 | 80;
}

interface ManagedPrinter {
  config: PrinterConfig;
  device: BluetoothDevice | null;
  connected: boolean;
  lastError?: string;
}

class _PrinterManager {
  private printers = new Map<PrinterRole, ManagedPrinter>();
  private subscriptions: BluetoothEventSubscription[] = [];

  /** 1. 申请蓝牙权限（Android 12+ 必需）*/
  async requestPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') return true;
    const apiLevel = Platform.Version as number;

    try {
      const perms: string[] = [];
      if (apiLevel >= 31) {
        // Android 12+
        perms.push(
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        );
      } else {
        perms.push(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        );
      }
      const result = await PermissionsAndroid.requestMultiple(perms as any);
      const allGranted = Object.values(result).every(
        (v) => v === PermissionsAndroid.RESULTS.GRANTED,
      );
      return allGranted;
    } catch (e) {
      console.warn('[Printer] permission error', e);
      return false;
    }
  }

  /** 2. 列出已配对的蓝牙设备（用户先在系统设置里配对一次）*/
  async listPairedDevices(): Promise<{ address: string; name: string }[]> {
    try {
      const isOn = await RNBluetoothClassic.isBluetoothEnabled();
      if (!isOn) {
        await RNBluetoothClassic.requestBluetoothEnabled();
      }
      const devices = await RNBluetoothClassic.getBondedDevices();
      return devices.map((d) => ({ address: d.address, name: d.name || d.address }));
    } catch (e: any) {
      console.warn('[Printer] listPairedDevices error', e?.message);
      return [];
    }
  }

  /** 3. 注册打印机（保存配置 + 立即尝试连接）*/
  async register(config: PrinterConfig): Promise<boolean> {
    try {
      const existing = this.printers.get(config.role);
      if (existing?.device) {
        try { await existing.device.disconnect(); } catch {}
      }

      const device = await RNBluetoothClassic.connectToDevice(config.device_address, {
        connectorType: 'rfcomm',
        delimiter: '\n',
      });

      this.printers.set(config.role, {
        config,
        device,
        connected: true,
      });

      return true;
    } catch (e: any) {
      console.warn('[Printer] connect error', config.role, e?.message);
      this.printers.set(config.role, {
        config,
        device: null,
        connected: false,
        lastError: e?.message ?? 'unknown',
      });
      return false;
    }
  }

  /** 4. 同时连接两台（串行）*/
  async connectAll(configs: PrinterConfig[]): Promise<Record<PrinterRole, boolean>> {
    const result = { cashier: false, kitchen: false } as Record<PrinterRole, boolean>;
    for (const c of configs) {
      result[c.role] = await this.register(c);
    }
    return result;
  }

  /** 5. 向某个角色的打印机写 base64 字节 */
  async print(role: PrinterRole, base64Payload: string): Promise<boolean> {
    const p = this.printers.get(role);
    if (!p?.device || !p.connected) {
      console.warn(`[Printer] ${role} not connected`);
      return false;
    }
    try {
      // @ts-ignore — writeToDevice / write 取决于版本，下面双 fallback
      if (typeof (p.device as any).write === 'function') {
        await (p.device as any).write(base64Payload, 'base64');
      } else {
        await RNBluetoothClassic.writeToDevice(p.device.address, base64Payload, 'base64');
      }
      return true;
    } catch (e: any) {
      console.warn(`[Printer] write ${role} failed`, e?.message);
      p.connected = false;
      p.lastError = e?.message ?? 'write failed';
      return false;
    }
  }

  /** 6. 获取打印机状态 */
  getStatus(role: PrinterRole): ManagedPrinter | undefined {
    return this.printers.get(role);
  }

  getAllStatus(): ManagedPrinter[] {
    return Array.from(this.printers.values());
  }

  /** 7. 断开 */
  async disconnect(role: PrinterRole) {
    const p = this.printers.get(role);
    if (p?.device) {
      try { await p.device.disconnect(); } catch {}
    }
    this.printers.delete(role);
  }

  async disconnectAll() {
    for (const role of this.printers.keys()) {
      await this.disconnect(role as PrinterRole);
    }
  }
}

export const PrinterManager = new _PrinterManager();
