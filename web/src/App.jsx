import React, { useState, useMemo, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode,
  FilePlus,
  FolderOpen,
  FolderPlus,
  GitBranch,
  GripVertical,
  HardDrive,
  History,
  Layers,
  Lock,
  Maximize2,
  Pencil,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shield,
  ShieldAlert,
  Sliders,
  Trash2,
  Undo2,
  Upload,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

// ============================================================================
// 1. CONSTANTS, BUS STYLES & MODULE LIBRARY
// ============================================================================

const BUS_STYLES = {
  POWER: { color: '#f59e0b', label: 'Power', layer: 'power' },
  GND: { color: '#94a3b8', label: 'Ground', layer: 'ground' },
  I2C: { color: '#38bdf8', label: 'I2C', layer: 'signal' },
  '1-WIRE': { color: '#10b981', label: '1-Wire', layer: 'signal' },
  UART: { color: '#a78bfa', label: 'UART', layer: 'signal' },
  SPI: { color: '#f472b6', label: 'SPI', layer: 'signal' },
  GPIO: { color: '#14b8a6', label: 'GPIO', layer: 'signal' },
  STRAP: { color: '#64748b', label: 'Strap', layer: 'signal' },
};

const GROUND_DOMAINS = [
  { id: 'GND_SYS', label: 'GND_SYS (Host Logic)' },
  { id: 'GND_ISO', label: 'GND_ISO (Isolated Secondary)' },
  { id: 'GND_FIELD', label: 'GND_FIELD (Field / Chassis)' },
];

const EMC_JOINT_MODES = [
  { id: 'none', label: 'Direct Copper (No Joint)' },
  { id: 'ferrite_bead', label: 'Ferrite Bead (100Ω @ 100MHz)' },
  { id: 'zero_ohm_jumper', label: '0Ω Net-Tie Jumper (DNP/Opt)' },
  { id: 'rc_snubber', label: 'RC Snubber (10Ω + 10nF Y2)' },
  { id: 'chassis_star_bond', label: 'Single-Point Star Ground Bond' },
];

const MODULE_LIBRARY = {
  rpi_40pin_host: {
    id: 'rpi_40pin_host',
    name: 'RPi 40-Pin Host Header',
    version: '1.1.0',
    category: 'Compute Host',
    inRepoYaml: true,
    tags: ['rpi', 'host', '40pin', 'i2c', 'uart', 'power'],
    description: 'Base 40-pin Raspberry Pi carrier host header supporting board inheritance (extends) for peripheral variants.',
    defaultGround: 'GND_SYS',
    variants: [
      { id: 'rpi3b_plus', label: 'Raspberry Pi 3B+', uartCount: 1, max3v3Ma: 500, max5vMa: 1500 },
      { id: 'rpi_zero_2w', label: 'Raspberry Pi Zero 2W', uartCount: 1, max3v3Ma: 300, max5vMa: 1000 },
      { id: 'nxp_frdm_imx93', label: 'NXP FRDM i.MX93 (40-pin)', uartCount: 3, max3v3Ma: 800, max5vMa: 2000 },
    ],
    ports: [
      { id: '5V_RAIL', aliases: ['pwr_5v'], label: '5V_RAIL', side: 'right', bus: 'POWER', role: 'provider', voltage: 5.0, maxMa: 1500, isoSide: 1 },
      { id: '3V3_SYS', aliases: ['pwr_3v3'], label: '3V3_SYS', side: 'right', bus: 'POWER', role: 'provider', voltage: 3.3, maxMa: 500, isoSide: 1 },
      { id: 'GND_SYS', aliases: ['gnd'], label: 'GND_SYS', side: 'right', bus: 'GND', role: 'provider', voltage: 0, isoSide: 1 },
      { id: 'I2C1', aliases: ['i2c1'], label: 'I2C1 (SDA/SCL)', side: 'right', bus: 'I2C', role: 'provider', voltage: 3.3, isoSide: 1 },
      { id: 'UART0', aliases: ['uart0'], label: 'UART0 (TX/RX)', side: 'right', bus: 'UART', role: 'provider', voltage: 3.3, isoSide: 1 },
    ],
    bom: [
      { mpn: 'SSQ-120-03-G-D', mfr: 'Samtec', desc: '2x20 2.54mm Female Header', qty: 1, unitCost: 2.15 },
    ],
    docs: [
      { title: 'Raspberry Pi 40-Pin GPIO Pinout', url: 'https://www.raspberrypi.com/documentation/computers/raspberry-pi.html' },
    ],
    related: [],
  },

  i2c_1wire_bridge: {
    id: 'i2c_1wire_bridge',
    name: 'DS2482-100 I2C→1-Wire Bridge',
    version: '1.0.0',
    category: 'Bus Bridge',
    inRepoYaml: true,
    tags: ['i2c', '1-wire', 'ds2482', 'bridge', 'sensor'],
    description: 'Single-channel I2C to 1-Wire master bridge with active slew-rate control and strong pull-up.',
    defaultGround: 'GND_SYS',
    hasI2cAddress: true,
    defaultI2cAddr: '0x18',
    validI2cAddrs: ['0x18', '0x19', '0x1A', '0x1B'],
    i2cStrapHint: 'AD0 / AD1 strap pins select 0x18–0x1B (7-bit)',
    ports: [
      { id: 'VCC', aliases: ['vdd'], label: 'VCC (3.3V)', side: 'left', bus: 'POWER', role: 'consumer', voltage: 3.3, currentMa: 15, required: true, isoSide: 1 },
      { id: 'GND', aliases: ['gnd'], label: 'GND', side: 'left', bus: 'GND', role: 'consumer', voltage: 0, required: true, isoSide: 1 },
      { id: 'I2C_IN', aliases: ['i2c_host'], label: 'I2C_IN', side: 'left', bus: 'I2C', role: 'consumer', voltage: 3.3, required: true, isoSide: 1 },
      { id: '1W_OUT', aliases: ['one_wire'], label: '1-WIRE_BUS', side: 'right', bus: '1-WIRE', role: 'provider', voltage: 3.3, isoSide: 1 },
      { id: 'GND_OUT', label: 'GND_REF', side: 'right', bus: 'GND', role: 'provider', voltage: 0, isoSide: 1 },
    ],
    bom: [
      { mpn: 'DS2482S-100+T&R', mfr: 'Analog Devices', desc: 'I2C to 1-Wire Bridge SOIC-8', qty: 1, unitCost: 2.85 },
      { mpn: 'RC0603FR-074K7L', mfr: 'Yageo', desc: '4.7kΩ 0603 Pull-up Resistor', qty: 2, unitCost: 0.02 },
    ],
    docs: [
      { title: 'DS2482-100 Datasheet (ADI)', url: 'https://www.analog.com/en/products/ds2482-100.html' },
    ],
    related: ['onewire_terminal'],
  },

  onewire_terminal: {
    id: 'onewire_terminal',
    name: '1-Wire Probe Terminal (DS18B20)',
    version: '1.0.0',
    category: 'Field Connector',
    inRepoYaml: false,
    tags: ['1-wire', 'ds18b20', 'terminal', 'esd', 'probe'],
    description: '3-pin pluggable screw terminal with TVS ESD protection for external DS18B20 temperature probes.',
    defaultGround: 'GND_SYS',
    ports: [
      { id: 'VDD', label: 'VDD (3.3V)', side: 'left', bus: 'POWER', role: 'consumer', voltage: 3.3, currentMa: 5, required: true, isoSide: 1 },
      { id: '1W_DATA', label: '1-WIRE_DQ', side: 'left', bus: '1-WIRE', role: 'consumer', voltage: 3.3, required: true, isoSide: 1 },
      { id: 'GND', label: 'GND', side: 'left', bus: 'GND', role: 'consumer', voltage: 0, required: true, isoSide: 1 },
    ],
    bom: [
      { mpn: '1984620', mfr: 'Phoenix Contact', desc: '3-Pos 3.5mm Screw Terminal', qty: 1, unitCost: 1.1 },
      { mpn: 'DS9503P+', mfr: 'Analog Devices', desc: '1-Wire ESD Protection Diode', qty: 1, unitCost: 0.95 },
    ],
    docs: [
      { title: 'DS18B20 Programmable Thermometer', url: 'https://www.analog.com/en/products/ds18b20.html' },
    ],
    related: ['i2c_1wire_bridge'],
  },

  bme280_sensor: {
    id: 'bme280_sensor',
    name: 'BME280 Env Sensor',
    version: '1.0.0',
    category: 'Sensor',
    inRepoYaml: false,
    tags: ['i2c', 'sensor', 'temperature', 'humidity', 'pressure', 'bme280'],
    description: 'Bosch BME280 temperature, humidity, and barometric pressure sensor over I2C.',
    defaultGround: 'GND_SYS',
    hasI2cAddress: true,
    defaultI2cAddr: '0x76',
    validI2cAddrs: ['0x76', '0x77'],
    i2cStrapHint: 'SDO=GND → 0x76, SDO=VDDIO → 0x77',
    ports: [
      { id: 'VDD', label: 'VDD_3V3', side: 'left', bus: 'POWER', role: 'consumer', voltage: 3.3, currentMa: 2, required: true, isoSide: 1 },
      { id: 'GND', label: 'GND', side: 'left', bus: 'GND', role: 'consumer', voltage: 0, required: true, isoSide: 1 },
      { id: 'I2C', label: 'I2C_BUS', side: 'left', bus: 'I2C', role: 'consumer', voltage: 3.3, required: true, isoSide: 1 },
    ],
    bom: [
      { mpn: 'BME280', mfr: 'Bosch Sensortec', desc: 'Digital Temp/Hum/Press LGA-8', qty: 1, unitCost: 3.9 },
    ],
    docs: [
      { title: 'Bosch BME280 Datasheet', url: 'https://www.bosch-sensortec.com/products/environmental-sensors/humidity-sensors-bme280/' },
    ],
    related: ['tca9548a_mux', 'iso_i2c_mux'],
  },

  tca9548a_mux: {
    id: 'tca9548a_mux',
    name: 'TCA9548A I2C Mux (Non-Iso)',
    version: '1.0.0',
    category: 'I2C Multiplexer',
    inRepoYaml: false,
    tags: ['i2c', 'mux', 'tca9548a', 'non-isolated'],
    description: '8-channel non-isolated I2C bus multiplexer to resolve address collisions on a single ground domain.',
    defaultGround: 'GND_SYS',
    hasI2cAddress: true,
    defaultI2cAddr: '0x70',
    validI2cAddrs: ['0x70', '0x71', '0x72', '0x73', '0x74', '0x75', '0x76', '0x77'],
    i2cStrapHint: 'A0 / A1 / A2 address pins (0x70–0x77)',
    ports: [
      { id: 'VCC', label: 'VCC (3.3V)', side: 'left', bus: 'POWER', role: 'consumer', voltage: 3.3, currentMa: 10, required: true, isoSide: 1 },
      { id: 'GND', label: 'GND', side: 'left', bus: 'GND', role: 'consumer', voltage: 0, required: true, isoSide: 1 },
      { id: 'I2C_IN', label: 'I2C_PRI', side: 'left', bus: 'I2C', role: 'consumer', voltage: 3.3, required: true, isoSide: 1 },
      { id: 'I2C_CH0', label: 'I2C_CH0', side: 'right', bus: 'I2C', role: 'provider', voltage: 3.3, isoSide: 1 },
      { id: 'I2C_CH1', label: 'I2C_CH1', side: 'right', bus: 'I2C', role: 'provider', voltage: 3.3, isoSide: 1 },
    ],
    bom: [
      { mpn: 'TCA9548APWR', mfr: 'Texas Instruments', desc: '8-Ch I2C Switch TSSOP-24', qty: 1, unitCost: 1.45 },
    ],
    docs: [
      { title: 'TI TCA9548A Datasheet', url: 'https://www.ti.com/product/TCA9548A' },
    ],
    related: ['iso_i2c_mux'],
  },

  iso_i2c_mux: {
    id: 'iso_i2c_mux',
    name: 'Isolated I2C Mux (ADuM1250 + TCA9548A)',
    version: '1.2.0',
    category: 'Isolated Interface',
    inRepoYaml: false,
    isolatedBarrier: true,
    isolationRating: '2.5kV',
    tags: ['i2c', 'isolated', 'mux', 'adum1250', 'galvanic', '2.5kv'],
    description: '2.5kVrms galvanically isolated I2C bus bridge paired with a secondary-side TCA9548A multiplexer.',
    defaultGround: 'GND_SYS',
    hasI2cAddress: true,
    defaultI2cAddr: '0x70',
    validI2cAddrs: ['0x70', '0x71', '0x72', '0x73', '0x74', '0x75', '0x76', '0x77'],
    i2cStrapHint: 'A0 / A1 / A2 address pins on secondary side (0x70–0x77)',
    ports: [
      { id: 'VCC1_PRI', label: 'VCC1_PRI', side: 'left', bus: 'POWER', role: 'consumer', voltage: 3.3, currentMa: 12, required: true, isoSide: 1 },
      { id: 'GND1_PRI', label: 'GND1_PRI', side: 'left', bus: 'GND', role: 'consumer', voltage: 0, required: true, isoSide: 1 },
      { id: 'I2C_PRI', label: 'I2C_PRI', side: 'left', bus: 'I2C', role: 'consumer', voltage: 3.3, required: true, isoSide: 1 },
      { id: 'VCC2_ISO', label: 'VCC2_ISO', side: 'right', bus: 'POWER', role: 'consumer', voltage: 3.3, currentMa: 18, required: true, isoSide: 2 },
      { id: 'GND2_ISO', label: 'GND2_ISO', side: 'right', bus: 'GND', role: 'consumer', voltage: 0, required: true, isoSide: 2 },
      { id: 'I2C_ISO_CH0', label: 'I2C_ISO_CH0', side: 'right', bus: 'I2C', role: 'provider', voltage: 3.3, isoSide: 2 },
      { id: 'I2C_ISO_CH1', label: 'I2C_ISO_CH1', side: 'right', bus: 'I2C', role: 'provider', voltage: 3.3, isoSide: 2 },
    ],
    bom: [
      { mpn: 'ADUM1250ARZ', mfr: 'Analog Devices', desc: 'Hot-Swappable Dual I2C Isolator 2.5kV', qty: 1, unitCost: 4.8 },
      { mpn: 'TCA9548APWR', mfr: 'Texas Instruments', desc: '8-Ch I2C Switch TSSOP-24', qty: 1, unitCost: 1.45 },
    ],
    docs: [
      { title: 'Analog Devices ADuM1250 Datasheet', url: 'https://www.analog.com/en/products/adum1250.html' },
      { title: 'TI TCA9548A Datasheet', url: 'https://www.ti.com/product/TCA9548A' },
    ],
    related: ['tca9548a_mux', 'iso_dcdc_5v_3v3'],
  },

  iso_dcdc_5v_3v3: {
    id: 'iso_dcdc_5v_3v3',
    name: 'Isolated DC-DC 5V→3.3V (1W)',
    version: '1.0.0',
    category: 'Isolated Power',
    inRepoYaml: false,
    isolatedBarrier: true,
    isolationRating: '2.5kV',
    tags: ['power', 'isolated', 'dcdc', '3.3v', '5v', 'galvanic'],
    description: '2.5kVrms isolated 1W DC-DC converter powering secondary isolated sensor buses.',
    defaultGround: 'GND_SYS',
    ports: [
      { id: 'VIN_5V', label: 'VIN_5V', side: 'left', bus: 'POWER', role: 'consumer', voltage: 5.0, currentMa: 240, required: true, isoSide: 1 },
      { id: 'GND_PRI', label: 'GND_PRI', side: 'left', bus: 'GND', role: 'consumer', voltage: 0, required: true, isoSide: 1 },
      { id: '3V3_ISO', label: '3V3_ISO', side: 'right', bus: 'POWER', role: 'provider', voltage: 3.3, maxMa: 300, isoSide: 2 },
      { id: 'GND_ISO', label: 'GND_ISO', side: 'right', bus: 'GND', role: 'provider', voltage: 0, isoSide: 2 },
    ],
    bom: [
      { mpn: 'B0503S-1WR3', mfr: 'MORNSUN', desc: '1W Isolated DC-DC 5V to 3.3V SIP-4', qty: 1, unitCost: 2.35 },
    ],
    docs: [
      { title: 'MORNSUN B0503S-1WR3 Datasheet', url: 'https://www.mornsun-power.com/' },
    ],
    related: ['iso_i2c_mux', 'ground_joint_bridge'],
  },

  ground_joint_bridge: {
    id: 'ground_joint_bridge',
    name: 'Ground Tie / Ferrite Bridge',
    version: '1.0.0',
    category: 'EMC / Ground Joint',
    inRepoYaml: false,
    isIntentionalJointBlock: true,
    tags: ['ground', 'gnd', 'emc', 'ferrite', 'net-tie', 'star-ground'],
    description: 'Intentional single-point ground tie (ferrite bead, 0Ω jumper, or Y2 RC snubber) between separate ground planes.',
    defaultGround: 'GND_SYS',
    ports: [
      { id: 'GND_A', label: 'GND_SIDE_A', side: 'left', bus: 'GND', role: 'consumer', voltage: 0, required: true, isoSide: 1 },
      { id: 'GND_B', label: 'GND_SIDE_B', side: 'right', bus: 'GND', role: 'provider', voltage: 0, isoSide: 1 },
    ],
    bom: [
      { mpn: 'BLM21PG221SN1D', mfr: 'Murata', desc: 'Ferrite Bead 220Ω 0805 2A', qty: 1, unitCost: 0.12 },
    ],
    docs: [
      { title: 'EMC Ground Partitioning & Net-Tie Guide', url: 'https://www.ti.com/lit/an/slyt512/slyt512.pdf' },
    ],
    related: ['iso_dcdc_5v_3v3'],
  },
};

const PRESETS = {
  rpi_1wire_carrier: {
    name: 'RPi 1-Wire Carrier (Valid)',
    sheetId: 'rpi_1wire_carrier',
    nodes: [
      { id: 'n_host', moduleId: 'rpi_40pin_host', x: 60, y: 120, variant: 'rpi3b_plus', groundDomain: 'GND_SYS' },
      { id: 'n_bridge', moduleId: 'i2c_1wire_bridge', x: 430, y: 120, i2cAddr: '0x18', groundDomain: 'GND_SYS' },
      { id: 'n_term', moduleId: 'onewire_terminal', x: 800, y: 130, groundDomain: 'GND_SYS' },
    ],
    edges: [
      { id: 'e1', fromNode: 'n_host', fromPort: '3V3_SYS', toNode: 'n_bridge', toPort: 'VCC' },
      { id: 'e2', fromNode: 'n_host', fromPort: 'GND_SYS', toNode: 'n_bridge', toPort: 'GND' },
      { id: 'e3', fromNode: 'n_host', fromPort: 'I2C1', toNode: 'n_bridge', toPort: 'I2C_IN' },
      { id: 'e4', fromNode: 'n_host', fromPort: '3V3_SYS', toNode: 'n_term', toPort: 'VDD' },
      { id: 'e5', fromNode: 'n_bridge', fromPort: '1W_OUT', toNode: 'n_term', toPort: '1W_DATA' },
      { id: 'e6', fromNode: 'n_bridge', fromPort: 'GND_OUT', toNode: 'n_term', toPort: 'GND' },
    ],
  },

  isolated_bus_valid: {
    name: 'Isolated Sensor Bus (Valid)',
    sheetId: 'isolated_sensor_bus',
    nodes: [
      { id: 'n_host', moduleId: 'rpi_40pin_host', x: 40, y: 170, variant: 'rpi3b_plus', groundDomain: 'GND_SYS' },
      { id: 'n_dcdc', moduleId: 'iso_dcdc_5v_3v3', x: 390, y: 40, groundDomain: 'GND_SYS' },
      { id: 'n_isomux', moduleId: 'iso_i2c_mux', x: 390, y: 270, i2cAddr: '0x70', groundDomain: 'GND_SYS' },
      { id: 'n_bme', moduleId: 'bme280_sensor', x: 810, y: 210, i2cAddr: '0x76', groundDomain: 'GND_ISO' },
    ],
    edges: [
      { id: 'e1', fromNode: 'n_host', fromPort: '5V_RAIL', toNode: 'n_dcdc', toPort: 'VIN_5V' },
      { id: 'e2', fromNode: 'n_host', fromPort: 'GND_SYS', toNode: 'n_dcdc', toPort: 'GND_PRI' },
      { id: 'e3', fromNode: 'n_host', fromPort: '3V3_SYS', toNode: 'n_isomux', toPort: 'VCC1_PRI' },
      { id: 'e4', fromNode: 'n_host', fromPort: 'GND_SYS', toNode: 'n_isomux', toPort: 'GND1_PRI' },
      { id: 'e5', fromNode: 'n_host', fromPort: 'I2C1', toNode: 'n_isomux', toPort: 'I2C_PRI' },
      { id: 'e6', fromNode: 'n_dcdc', fromPort: '3V3_ISO', toNode: 'n_isomux', toPort: 'VCC2_ISO' },
      { id: 'e7', fromNode: 'n_dcdc', fromPort: 'GND_ISO', toNode: 'n_isomux', toPort: 'GND2_ISO' },
      { id: 'e8', fromNode: 'n_dcdc', fromPort: '3V3_ISO', toNode: 'n_bme', toPort: 'VDD' },
      { id: 'e9', fromNode: 'n_dcdc', fromPort: 'GND_ISO', toNode: 'n_bme', toPort: 'GND' },
      { id: 'e10', fromNode: 'n_isomux', fromPort: 'I2C_ISO_CH0', toNode: 'n_bme', toPort: 'I2C' },
    ],
  },

  isolation_breach_demo: {
    name: 'Isolation Breach Demo (Error)',
    sheetId: 'isolation_breach_demo',
    nodes: [
      { id: 'n_host', moduleId: 'rpi_40pin_host', x: 40, y: 170, variant: 'rpi3b_plus', groundDomain: 'GND_SYS' },
      { id: 'n_dcdc', moduleId: 'iso_dcdc_5v_3v3', x: 390, y: 40, groundDomain: 'GND_SYS' },
      { id: 'n_isomux', moduleId: 'iso_i2c_mux', x: 390, y: 270, i2cAddr: '0x70', groundDomain: 'GND_SYS' },
      { id: 'n_bme', moduleId: 'bme280_sensor', x: 810, y: 210, i2cAddr: '0x76', groundDomain: 'GND_ISO' },
    ],
    edges: [
      { id: 'e1', fromNode: 'n_host', fromPort: '5V_RAIL', toNode: 'n_dcdc', toPort: 'VIN_5V' },
      { id: 'e2', fromNode: 'n_host', fromPort: 'GND_SYS', toNode: 'n_dcdc', toPort: 'GND_PRI' },
      { id: 'e3', fromNode: 'n_host', fromPort: '3V3_SYS', toNode: 'n_isomux', toPort: 'VCC1_PRI' },
      { id: 'e4', fromNode: 'n_host', fromPort: 'GND_SYS', toNode: 'n_isomux', toPort: 'GND1_PRI' },
      { id: 'e5', fromNode: 'n_host', fromPort: 'I2C1', toNode: 'n_isomux', toPort: 'I2C_PRI' },
      { id: 'e6', fromNode: 'n_dcdc', fromPort: '3V3_ISO', toNode: 'n_isomux', toPort: 'VCC2_ISO' },
      { id: 'e7', fromNode: 'n_dcdc', fromPort: 'GND_ISO', toNode: 'n_isomux', toPort: 'GND2_ISO' },
      { id: 'e8', fromNode: 'n_dcdc', fromPort: '3V3_ISO', toNode: 'n_bme', toPort: 'VDD' },
      { id: 'e9_breach', fromNode: 'n_host', fromPort: 'GND_SYS', toNode: 'n_bme', toPort: 'GND' },
      { id: 'e10', fromNode: 'n_isomux', fromPort: 'I2C_ISO_CH0', toNode: 'n_bme', toPort: 'I2C' },
    ],
  },

  ground_joint_demo: {
    name: 'Intentional Ground Joint (Advisory)',
    sheetId: 'ground_joint_demo',
    nodes: [
      { id: 'n_host', moduleId: 'rpi_40pin_host', x: 40, y: 170, variant: 'rpi3b_plus', groundDomain: 'GND_SYS' },
      { id: 'n_dcdc', moduleId: 'iso_dcdc_5v_3v3', x: 390, y: 40, groundDomain: 'GND_SYS' },
      { id: 'n_isomux', moduleId: 'iso_i2c_mux', x: 390, y: 270, i2cAddr: '0x70', groundDomain: 'GND_SYS' },
      { id: 'n_bme', moduleId: 'bme280_sensor', x: 810, y: 210, i2cAddr: '0x76', groundDomain: 'GND_ISO' },
    ],
    edges: [
      { id: 'e1', fromNode: 'n_host', fromPort: '5V_RAIL', toNode: 'n_dcdc', toPort: 'VIN_5V' },
      { id: 'e2', fromNode: 'n_host', fromPort: 'GND_SYS', toNode: 'n_dcdc', toPort: 'GND_PRI' },
      { id: 'e3', fromNode: 'n_host', fromPort: '3V3_SYS', toNode: 'n_isomux', toPort: 'VCC1_PRI' },
      { id: 'e4', fromNode: 'n_host', fromPort: 'GND_SYS', toNode: 'n_isomux', toPort: 'GND1_PRI' },
      { id: 'e5', fromNode: 'n_host', fromPort: 'I2C1', toNode: 'n_isomux', toPort: 'I2C_PRI' },
      { id: 'e6', fromNode: 'n_dcdc', fromPort: '3V3_ISO', toNode: 'n_isomux', toPort: 'VCC2_ISO' },
      { id: 'e7', fromNode: 'n_dcdc', fromPort: 'GND_ISO', toNode: 'n_isomux', toPort: 'GND2_ISO' },
      { id: 'e8', fromNode: 'n_dcdc', fromPort: '3V3_ISO', toNode: 'n_bme', toPort: 'VDD' },
      { id: 'e9', fromNode: 'n_dcdc', fromPort: 'GND_ISO', toNode: 'n_bme', toPort: 'GND' },
      { id: 'e10', fromNode: 'n_isomux', fromPort: 'I2C_ISO_CH0', toNode: 'n_bme', toPort: 'I2C' },
      { id: 'e11_joint', fromNode: 'n_host', fromPort: 'GND_SYS', toNode: 'n_dcdc', toPort: 'GND_ISO', jointMode: 'ferrite_bead' },
    ],
  },
};

// ============================================================================
// 2. PORT LAYOUT HELPERS
// ============================================================================

function getEffectivePorts(node, mod) {
  if (!mod || !Array.isArray(mod.ports)) return [];
  const sideOverrides = node.portSides || {};
  const mapped = mod.ports.map((p) => ({
    ...p,
    side: sideOverrides[p.id] || p.side || 'left',
  }));
  if (Array.isArray(node.portOrder) && node.portOrder.length > 0) {
    const rank = new Map(node.portOrder.map((id, idx) => [id, idx]));
    return [...mapped].sort((a, b) => {
      const ra = rank.has(a.id) ? rank.get(a.id) : 9999;
      const rb = rank.has(b.id) ? rank.get(b.id) : 9999;
      return ra - rb;
    });
  }
  return mapped;
}

function normalizePortKey(id) {
  const cleaned = String(id || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return '';
  return /^[a-z]/.test(cleaned) ? cleaned : `p_${cleaned}`;
}

function mergeModuleWithBuiltin(mod, builtin) {
  if (!builtin) return mod;
  return {
    ...mod,
    isolatedBarrier: Boolean(mod.isolatedBarrier || builtin.isolatedBarrier),
    isolationRating: mod.isolationRating || builtin.isolationRating,
    isIntentionalJointBlock: Boolean(
      mod.isIntentionalJointBlock || builtin.isIntentionalJointBlock
    ),
    i2cStrapHint: mod.i2cStrapHint || builtin.i2cStrapHint || '',
    bom: Array.isArray(mod.bom) && mod.bom.length > 0 ? mod.bom : builtin.bom || [],
    docs: Array.isArray(mod.docs) && mod.docs.length > 0 ? mod.docs : builtin.docs || [],
    related:
      Array.isArray(mod.related) && mod.related.length > 0
        ? mod.related
        : builtin.related || [],
  };
}

function buildMergedLibrary(diskLib, customMods) {
  const merged = { ...MODULE_LIBRARY };
  Object.entries(diskLib || {}).forEach(([id, mod]) => {
    merged[id] = mergeModuleWithBuiltin(mod, MODULE_LIBRARY[id]);
  });
  Object.entries(customMods || {}).forEach(([id, mod]) => {
    merged[id] = mergeModuleWithBuiltin(mod, merged[id] || MODULE_LIBRARY[id]);
  });
  return merged;
}

function getPortMeta(node, portId, moduleLibrary) {
  const mod = moduleLibrary[node.moduleId];
  if (!mod || !portId) return null;
  const ports = getEffectivePorts(node, mod);
  const exact =
    ports.find((p) => p.id === portId) ||
    ports.find((p) => Array.isArray(p.aliases) && p.aliases.includes(portId));
  if (exact) return exact;

  // Match case-insensitively and against Python canonical snake_case / p_-prefixed IDs
  const lower = String(portId).toLowerCase();
  const snake = normalizePortKey(portId);
  return (
    ports.find(
      (p) =>
        p.id.toLowerCase() === lower ||
        p.id.toLowerCase() === snake ||
        normalizePortKey(p.id) === snake ||
        (Array.isArray(p.aliases) &&
          p.aliases.some(
            (a) => a.toLowerCase() === lower || normalizePortKey(a) === snake
          ))
    ) || null
  );
}

function resolvePortId(node, portId, moduleLibrary) {
  const meta = getPortMeta(node, portId, moduleLibrary);
  return meta ? meta.id : portId;
}

function normalizeSheetEdgesForLibrary(sheet, moduleLibrary) {
  const nodeMap = new Map((sheet.nodes || []).map((n) => [n.id, n]));
  const nextEdges = (sheet.edges || []).map((e) => {
    const fn = nodeMap.get(e.fromNode);
    const tn = nodeMap.get(e.toNode);
    return {
      ...e,
      fromPort: fn ? resolvePortId(fn, e.fromPort, moduleLibrary) : e.fromPort,
      toPort: tn ? resolvePortId(tn, e.toPort, moduleLibrary) : e.toPort,
    };
  });
  return { ...sheet, edges: nextEdges };
}

function getEdgeLayer(edge, nodes, moduleLibrary) {
  const fromNode = nodes.find((n) => n.id === edge.fromNode);
  const toNode = nodes.find((n) => n.id === edge.toNode);
  const p1 = fromNode ? getPortMeta(fromNode, edge.fromPort, moduleLibrary) : null;
  const p2 = toNode ? getPortMeta(toNode, edge.toPort, moduleLibrary) : null;
  const bus = p1?.bus || p2?.bus || 'I2C';
  return BUS_STYLES[bus]?.layer || 'signal';
}

// ============================================================================
// 3. ELECTRICAL RULE CHECK (ERC) & GALVANIC ISOLATION ENGINE
// ============================================================================

function runErcEngine(nodes, edges, moduleLibrary) {
  const errors = [];
  const intentionalJoints = [];
  const nodeStatus = {};
  const breachEdgeIds = new Set();
  const jointEdgeIds = new Set();

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  nodes.forEach((n) => {
    nodeStatus[n.id] = { errors: [], warnings: [] };
  });

  // 3A. Edge compatibility (bus type & voltage match)
  edges.forEach((edge) => {
    const nA = nodeMap.get(edge.fromNode);
    const nB = nodeMap.get(edge.toNode);
    if (!nA || !nB) return;
    const pA = getPortMeta(nA, edge.fromPort, moduleLibrary);
    const pB = getPortMeta(nB, edge.toPort, moduleLibrary);
    if (!pA || !pB) return;

    if (pA.bus !== pB.bus) {
      const msg = `Bus mismatch: ${nA.id}.${pA.id} (${pA.bus}) connected to ${nB.id}.${pB.id} (${pB.bus}).`;
      errors.push({ type: 'bus_mismatch', message: msg, nodeIds: [nA.id, nB.id], edgeId: edge.id });
      nodeStatus[nA.id].errors.push(msg);
      nodeStatus[nB.id].errors.push(msg);
      breachEdgeIds.add(edge.id);
    }

    if (
      pA.bus === 'POWER' &&
      pB.bus === 'POWER' &&
      typeof pA.voltage === 'number' &&
      typeof pB.voltage === 'number' &&
      Math.abs(pA.voltage - pB.voltage) > 0.25
    ) {
      const msg = `Voltage mismatch: ${nA.id}.${pA.id} (${pA.voltage}V) wired to ${nB.id}.${pB.id} (${pB.voltage}V).`;
      errors.push({ type: 'voltage_mismatch', message: msg, nodeIds: [nA.id, nB.id], edgeId: edge.id });
      nodeStatus[nA.id].errors.push(msg);
      nodeStatus[nB.id].errors.push(msg);
      breachEdgeIds.add(edge.id);
    }

    if (edge.jointMode && edge.jointMode !== 'none') {
      const modeLabel = EMC_JOINT_MODES.find((m) => m.id === edge.jointMode)?.label || edge.jointMode;
      const msg = `Intentional EMC joint (${modeLabel}) between ${nA.id}.${pA.id} and ${nB.id}.${pB.id}.`;
      intentionalJoints.push({ type: 'emc_joint', message: msg, nodeIds: [nA.id, nB.id], edgeId: edge.id });
      nodeStatus[nA.id].warnings.push(msg);
      nodeStatus[nB.id].warnings.push(msg);
      jointEdgeIds.add(edge.id);
    }
  });

  // 3B. Required input port satisfaction & valid I2C address range
  nodes.forEach((node) => {
    const mod = moduleLibrary[node.moduleId];
    if (!mod) return;

    mod.ports.forEach((port) => {
      // Only enforce required connectivity on consumer inputs (unused host provider rails like 5V are valid)
      if (!port.required || port.role === 'provider') return;
      const connected = edges.some(
        (e) =>
          (e.fromNode === node.id && e.fromPort === port.id) ||
          (e.toNode === node.id && e.toPort === port.id)
      );
      if (!connected) {
        const msg = `${mod.name} (${node.id}): required ${port.bus} input "${port.label}" is unconnected.`;
        errors.push({ type: 'unconnected_required', message: msg, nodeIds: [node.id] });
        nodeStatus[node.id].errors.push(msg);
      }
    });

    if (mod.hasI2cAddress && Array.isArray(mod.validI2cAddrs) && mod.validI2cAddrs.length > 0) {
      const addr = (node.i2cAddr || mod.defaultI2cAddr || '').toLowerCase();
      const validLower = mod.validI2cAddrs.map((a) => a.toLowerCase());
      if (addr && !validLower.includes(addr)) {
        const msg = `${mod.name} (${node.id}): I2C address ${node.i2cAddr} is outside hardware range (${mod.validI2cAddrs.join(', ')}).`;
        errors.push({ type: 'i2c_range', message: msg, nodeIds: [node.id] });
        nodeStatus[node.id].errors.push(msg);
      }
    }
  });

  // 3C. I2C address collision check per electrical I2C bus segment
  const i2cAdj = new Map();
  const addI2cLink = (k1, k2) => {
    if (!i2cAdj.has(k1)) i2cAdj.set(k1, new Set());
    if (!i2cAdj.has(k2)) i2cAdj.set(k2, new Set());
    i2cAdj.get(k1).add(k2);
    i2cAdj.get(k2).add(k1);
  };
  edges.forEach((e) => {
    const nA = nodeMap.get(e.fromNode);
    const nB = nodeMap.get(e.toNode);
    if (!nA || !nB) return;
    const pA = getPortMeta(nA, e.fromPort, moduleLibrary);
    const pB = getPortMeta(nB, e.toPort, moduleLibrary);
    if (pA?.bus === 'I2C' && pB?.bus === 'I2C') {
      addI2cLink(`${nA.id}:${pA.id}`, `${nB.id}:${pB.id}`);
    }
  });

  const visitedI2c = new Set();
  for (const startKey of i2cAdj.keys()) {
    if (visitedI2c.has(startKey)) continue;
    const queue = [startKey];
    visitedI2c.add(startKey);
    const segmentNodes = new Set();
    while (queue.length > 0) {
      const curr = queue.shift();
      const [nid, pid] = curr.split(':');
      const node = nodeMap.get(nid);
      const port = node ? getPortMeta(node, pid, moduleLibrary) : null;
      if (node && port && port.role === 'consumer') {
        segmentNodes.add(nid);
      }
      for (const nxt of i2cAdj.get(curr) || []) {
        if (!visitedI2c.has(nxt)) {
          visitedI2c.add(nxt);
          queue.push(nxt);
        }
      }
    }
    const addrMap = new Map();
    segmentNodes.forEach((nid) => {
      const node = nodeMap.get(nid);
      const mod = node ? moduleLibrary[node.moduleId] : null;
      if (!mod?.hasI2cAddress) return;
      const addr = (node.i2cAddr || mod.defaultI2cAddr || '').toLowerCase();
      if (!addr) return;
      if (!addrMap.has(addr)) addrMap.set(addr, []);
      addrMap.get(addr).push(node);
    });
    addrMap.forEach((colliding, addr) => {
      if (colliding.length > 1) {
        const ids = colliding.map((n) => n.id);
        const msg = `I2C address collision at ${addr.toUpperCase()} on shared bus segment (${ids.join(', ')}).`;
        errors.push({ type: 'i2c_collision', message: msg, nodeIds: ids });
        ids.forEach((id) => nodeStatus[id].errors.push(msg));
      }
    });
  }

  // 3D. Galvanic Isolation Barrier Breach Detection (BFS over non-joint copper graph)
  // Each block is modeled as side-nodes `${node.id}:side1` (and `:side2` if isolatedBarrier)
  const copperAdj = new Map();
  const addCopperEdge = (u, v, edgeId, isJoint = false) => {
    if (!copperAdj.has(u)) copperAdj.set(u, []);
    if (!copperAdj.has(v)) copperAdj.set(v, []);
    copperAdj.get(u).push({ to: v, edgeId, isJoint });
    copperAdj.get(v).push({ to: u, edgeId, isJoint });
  };

  edges.forEach((edge) => {
    const nA = nodeMap.get(edge.fromNode);
    const nB = nodeMap.get(edge.toNode);
    if (!nA || !nB) return;
    const modA = moduleLibrary[nA.moduleId];
    const modB = moduleLibrary[nB.moduleId];
    const pA = getPortMeta(nA, edge.fromPort, moduleLibrary);
    const pB = getPortMeta(nB, edge.toPort, moduleLibrary);
    if (!modA || !modB || !pA || !pB) return;

    const sideA = modA.isolatedBarrier ? (pA.isoSide || 1) : 1;
    const sideB = modB.isolatedBarrier ? (pB.isoSide || 1) : 1;
    const u = `${nA.id}:side${sideA}`;
    const v = `${nB.id}:side${sideB}`;
    const isJoint =
      (edge.jointMode && edge.jointMode !== 'none') ||
      modA.isIntentionalJointBlock ||
      modB.isIntentionalJointBlock;
    addCopperEdge(u, v, edge.id, isJoint);
  });

  // For each isolated block, verify no copper-only path bridges side1 <-> side2
  nodes.forEach((node) => {
    const mod = moduleLibrary[node.moduleId];
    if (!mod?.isolatedBarrier) return;
    const start = `${node.id}:side1`;
    const target = `${node.id}:side2`;

    // BFS skipping intentional joints
    const queue = [{ key: start, edgePath: [] }];
    const visited = new Set([start]);
    let foundCopperBreach = null;

    while (queue.length > 0) {
      const { key, edgePath } = queue.shift();
      if (key === target) {
        foundCopperBreach = edgePath;
        break;
      }
      for (const link of copperAdj.get(key) || []) {
        if (link.isJoint) continue;
        if (!visited.has(link.to)) {
          visited.add(link.to);
          queue.push({ key: link.to, edgePath: [...edgePath, link.edgeId] });
        }
      }
    }

    if (foundCopperBreach) {
      const msg = `Galvanic isolation breach across ${mod.name} (${node.id}): primary and secondary sides are copper-bridged.`;
      errors.push({
        type: 'isolation_breach',
        message: msg,
        nodeIds: [node.id],
        edgeIds: foundCopperBreach,
      });
      nodeStatus[node.id].errors.push(msg);
      foundCopperBreach.forEach((eid) => breachEdgeIds.add(eid));
    } else {
      // Check if an intentional joint bridges side1 <-> side2 so we log advisory
      const q2 = [{ key: start, usedJoint: false }];
      const v2 = new Set([start]);
      let bridgedByJoint = false;
      while (q2.length > 0) {
        const { key, usedJoint } = q2.shift();
        if (key === target && usedJoint) {
          bridgedByJoint = true;
          break;
        }
        for (const link of copperAdj.get(key) || []) {
          if (!v2.has(link.to)) {
            v2.add(link.to);
            q2.push({ key: link.to, usedJoint: usedJoint || link.isJoint });
          }
        }
      }
      if (bridgedByJoint) {
        const msg = `${mod.name} (${node.id}): primary/secondary domains linked via intentional EMC ground joint.`;
        nodeStatus[node.id].warnings.push(msg);
      }
    }
  });

  // 3E. Intentional ground joint block advisory
  nodes.forEach((node) => {
    const mod = moduleLibrary[node.moduleId];
    if (mod?.isIntentionalJointBlock) {
      const msg = `Intentional Ground Tie block (${node.id}) placed on sheet.`;
      intentionalJoints.push({ type: 'joint_block', message: msg, nodeIds: [node.id] });
      nodeStatus[node.id].warnings.push(msg);
    }
  });

  return {
    errors,
    intentionalJoints,
    nodeStatus,
    breachEdgeIds,
    jointEdgeIds,
  };
}

// ============================================================================
// 4. OBSTACLE-AWARE 90° SCHEMATIC ROUTER WITH LANE SPACING & JUNCTION DOTS
// ============================================================================

function simplifyOrthoPoints(pts) {
  if (!pts || pts.length <= 2) return pts || [];
  const cleaned = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = cleaned[cleaned.length - 1];
    const curr = pts[i];
    if (Math.hypot(curr.x - prev.x, curr.y - prev.y) < 0.5) continue;
    cleaned.push(curr);
  }
  if (cleaned.length <= 2) return cleaned;
  const out = [cleaned[0]];
  for (let i = 1; i < cleaned.length - 1; i++) {
    const a = out[out.length - 1];
    const b = cleaned[i];
    const c = cleaned[i + 1];
    const sameX = Math.abs(a.x - b.x) < 0.5 && Math.abs(b.x - c.x) < 0.5;
    const sameY = Math.abs(a.y - b.y) < 0.5 && Math.abs(b.y - c.y) < 0.5;
    if (!sameX && !sameY) out.push(b);
  }
  out.push(cleaned[cleaned.length - 1]);
  return out;
}

function pointsToRoundedPath(pts, radius = 3) {
  const clean = simplifyOrthoPoints(pts);
  if (clean.length === 0) return '';
  if (clean.length === 1) return `M ${clean[0].x} ${clean[0].y}`;
  if (clean.length === 2) {
    return `M ${clean[0].x.toFixed(1)} ${clean[0].y.toFixed(1)} L ${clean[1].x.toFixed(1)} ${clean[1].y.toFixed(1)}`;
  }

  let d = `M ${clean[0].x.toFixed(1)} ${clean[0].y.toFixed(1)}`;
  for (let i = 1; i < clean.length - 1; i++) {
    const p0 = clean[i - 1];
    const p1 = clean[i];
    const p2 = clean[i + 1];

    const v1x = p0.x - p1.x;
    const v1y = p0.y - p1.y;
    const v2x = p2.x - p1.x;
    const v2y = p2.y - p1.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 < 0.5 || l2 < 0.5) continue;

    const r = Math.min(radius, l1 / 2, l2 / 2);
    const s1x = p1.x + (v1x / l1) * r;
    const s1y = p1.y + (v1y / l1) * r;
    const s2x = p1.x + (v2x / l2) * r;
    const s2y = p1.y + (v2y / l2) * r;

    d += ` L ${s1x.toFixed(1)} ${s1y.toFixed(1)} Q ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${s2x.toFixed(1)} ${s2y.toFixed(1)}`;
  }
  const last = clean[clean.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

function segmentIntersectsRect(ax, ay, bx, by, rect) {
  const minX = Math.min(ax, bx);
  const maxX = Math.max(ax, bx);
  const minY = Math.min(ay, by);
  const maxY = Math.max(ay, by);
  if (Math.abs(ay - by) < 0.5) {
    return ay > rect.top && ay < rect.bottom && maxX > rect.left && minX < rect.right;
  }
  if (Math.abs(ax - bx) < 0.5) {
    return ax > rect.left && ax < rect.right && maxY > rect.top && minY < rect.bottom;
  }
  return false;
}

function polylineHitsObstacles(pts, obstacles) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    for (let j = 0; j < obstacles.length; j++) {
      if (segmentIntersectsRect(a.x, a.y, b.x, b.y, obstacles[j])) return true;
    }
  }
  return false;
}

function polylineLength(pts) {
  let len = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    len += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
  }
  return len;
}

function evaluateOrthoRoute(pts, netKey, placedSegments, portDotList) {
  const clean = simplifyOrthoPoints(pts);
  let score = polylineLength(clean);
  const bends = Math.max(0, clean.length - 2);
  score += bends * 95;

  // Penalize parallel overlap, near-corner crossings, and perpendicular crossings with other nets
  for (let i = 0; i < clean.length - 1; i++) {
    const a = clean[i];
    const b = clean[i + 1];
    const isH = Math.abs(a.y - b.y) < 0.5;
    const minX = Math.min(a.x, b.x);
    const maxX = Math.max(a.x, b.x);
    const minY = Math.min(a.y, b.y);
    const maxY = Math.max(a.y, b.y);

    for (let j = 0; j < placedSegments.length; j++) {
      const seg = placedSegments[j];
      if (seg.netKey === netKey) continue;

      if (isH && seg.isH) {
        // Parallel horizontal wires from different nets
        if (Math.abs(a.y - seg.y1) < 8 && maxX > seg.minX - 6 && minX < seg.maxX + 6) {
          score += Math.abs(a.y - seg.y1) < 2 ? 4000 : 700;
        }
      } else if (!isH && !seg.isH) {
        // Parallel vertical wires from different nets
        if (Math.abs(a.x - seg.x1) < 8 && maxY > seg.minY - 6 && minY < seg.maxY + 6) {
          score += Math.abs(a.x - seg.x1) < 2 ? 4000 : 700;
        }
      } else {
        // Perpendicular 90° crossing check
        const hSeg = isH ? { y: a.y, minX, maxX } : { y: seg.y1, minX: seg.minX, maxX: seg.maxX };
        const vSeg = isH ? { x: seg.x1, minY: seg.minY, maxY: seg.maxY } : { x: a.x, minY, maxY };
        if (
          vSeg.x > hSeg.minX + 1 &&
          vSeg.x < hSeg.maxX - 1 &&
          hSeg.y > vSeg.minY + 1 &&
          hSeg.y < vSeg.maxY - 1
        ) {
          score += 450;
          // Discourage placing a corner bend right on top of a crossing
          const nearEnd =
            Math.abs(vSeg.x - hSeg.minX) < 12 ||
            Math.abs(vSeg.x - hSeg.maxX) < 12 ||
            Math.abs(hSeg.y - vSeg.minY) < 12 ||
            Math.abs(hSeg.y - vSeg.maxY) < 12;
          if (nearEnd) score += 350;
        }
      }
    }
  }

  // Keep bends away from unrelated port dots
  for (let i = 1; i < clean.length - 1; i++) {
    const pt = clean[i];
    for (let k = 0; k < portDotList.length; k++) {
      if (Math.hypot(pt.x - portDotList[k].x, pt.y - portDotList[k].y) < 10) {
        score += 300;
      }
    }
  }

  return { pts: clean, score };
}

function hananGridRoute(exitStart, exitEnd, obstacles, extraXs, extraYs) {
  const xSet = new Set([Math.round(exitStart.x), Math.round(exitEnd.x)]);
  const ySet = new Set([Math.round(exitStart.y), Math.round(exitEnd.y)]);
  extraXs.forEach((v) => xSet.add(Math.round(v)));
  extraYs.forEach((v) => ySet.add(Math.round(v)));

  const xs = Array.from(xSet).sort((a, b) => a - b);
  const ys = Array.from(ySet).sort((a, b) => a - b);
  const sxIdx = xs.indexOf(Math.round(exitStart.x));
  const syIdx = ys.indexOf(Math.round(exitStart.y));
  const exIdx = xs.indexOf(Math.round(exitEnd.x));
  const eyIdx = ys.indexOf(Math.round(exitEnd.y));
  if (sxIdx < 0 || syIdx < 0 || exIdx < 0 || eyIdx < 0) return null;

  // Dijkstra over (xi, yi, dir: 0=H, 1=V) with turn penalty
  const cols = xs.length;
  const rows = ys.length;
  const keyOf = (xi, yi, dir) => ((yi * cols + xi) << 1) | dir;
  const dist = new Map();
  const prev = new Map();
  const pq = [];

  const push = (cost, xi, yi, dir) => {
    pq.push({ cost, xi, yi, dir });
  };

  for (const initDir of [0, 1]) {
    const k = keyOf(sxIdx, syIdx, initDir);
    dist.set(k, 0);
    push(0, sxIdx, syIdx, initDir);
  }

  let bestEndKey = null;
  let bestEndCost = Infinity;

  while (pq.length > 0) {
    let minI = 0;
    for (let i = 1; i < pq.length; i++) {
      if (pq[i].cost < pq[minI].cost) minI = i;
    }
    const curr = pq.splice(minI, 1)[0];
    const currKey = keyOf(curr.xi, curr.yi, curr.dir);
    if (curr.cost > (dist.get(currKey) ?? Infinity)) continue;

    if (curr.xi === exIdx && curr.yi === eyIdx) {
      if (curr.cost < bestEndCost) {
        bestEndCost = curr.cost;
        bestEndKey = currKey;
      }
      break;
    }

    const x0 = xs[curr.xi];
    const y0 = ys[curr.yi];
    const neighbors = [
      { xi: curr.xi - 1, yi: curr.yi, dir: 0 },
      { xi: curr.xi + 1, yi: curr.yi, dir: 0 },
      { xi: curr.xi, yi: curr.yi - 1, dir: 1 },
      { xi: curr.xi, yi: curr.yi + 1, dir: 1 },
    ];

    for (const nb of neighbors) {
      if (nb.xi < 0 || nb.xi >= cols || nb.yi < 0 || nb.yi >= rows) continue;
      const x1 = xs[nb.xi];
      const y1 = ys[nb.yi];
      let blocked = false;
      for (let o = 0; o < obstacles.length; o++) {
        if (segmentIntersectsRect(x0, y0, x1, y1, obstacles[o])) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      const stepCost = Math.abs(x1 - x0) + Math.abs(y1 - y0) + (nb.dir !== curr.dir ? 120 : 0);
      const nextCost = curr.cost + stepCost;
      const nk = keyOf(nb.xi, nb.yi, nb.dir);
      if (nextCost < (dist.get(nk) ?? Infinity)) {
        dist.set(nk, nextCost);
        prev.set(nk, currKey);
        push(nextCost, nb.xi, nb.yi, nb.dir);
      }
    }
  }

  if (bestEndKey === null) return null;
  const path = [];
  let walk = bestEndKey;
  while (walk !== undefined) {
    const cell = walk >> 1;
    const yi = Math.floor(cell / cols);
    const xi = cell % cols;
    path.push({ x: xs[xi], y: ys[yi] });
    walk = prev.get(walk);
  }
  path.reverse();
  return simplifyOrthoPoints(path);
}

function routeAllVisibleEdges(visibleEdges, nodes, portPositions, nodeSizes, moduleLibrary, mode) {
  const PAD = 10;
  const STUB = 16;

  const rawBoxes = nodes.map((n) => {
    const sz = nodeSizes[n.id] || { width: 252, height: 150 };
    return {
      nodeId: n.id,
      left: n.x,
      right: n.x + sz.width,
      top: n.y,
      bottom: n.y + sz.height,
    };
  });

  const obstacles = rawBoxes.map((b) => ({
    nodeId: b.nodeId,
    left: b.left - PAD,
    right: b.right + PAD,
    top: b.top - PAD,
    bottom: b.bottom + PAD,
  }));

  const portDotList = Object.values(portPositions);

  // Group edges sharing the same source pin so they can share a clean trunk + junction dot
  const netCounts = new Map();
  visibleEdges.forEach((e) => {
    const netKey = `${e.fromNode}:${e.fromPort}`;
    netCounts.set(netKey, (netCounts.get(netKey) || 0) + 1);
  });

  // Classify and order edges for planar non-crossing channel stacking:
  //   0 = same-side C-routes (local inner/outer brackets)
  //   1 = straight 0-bend facing routes
  //   2 = facing-forward going-DOWN routes (bottom-most pStart.y first -> stacks inner-to-outer)
  //   3 = facing-forward going-UP routes (top-most pStart.y first -> stacks inner-to-outer)
  //   4 = wrap-around / backward routes
  const classifyEdge = (edge) => {
    const p1 = portPositions[`${edge.fromNode}:${edge.fromPort}`];
    const p2 = portPositions[`${edge.toNode}:${edge.toPort}`];
    const nF = nodes.find((n) => n.id === edge.fromNode);
    const nT = nodes.find((n) => n.id === edge.toNode);
    const sDir = (nF ? getPortMeta(nF, edge.fromPort, moduleLibrary)?.side : 'right') === 'left' ? -1 : 1;
    const eDir = (nT ? getPortMeta(nT, edge.toPort, moduleLibrary)?.side : 'left') === 'left' ? -1 : 1;
    if (!p1 || !p2) return { group: 4, key: 0 };

    if (sDir === eDir) {
      return { group: 0, key: Math.hypot(p2.x - p1.x, p2.y - p1.y) };
    }
    const ex1 = p1.x + sDir * STUB;
    const ex2 = p2.x + eDir * STUB;
    const facingForward =
      (sDir === 1 && eDir === -1 && ex1 <= ex2 + 2) ||
      (sDir === -1 && eDir === 1 && ex1 >= ex2 - 2);
    if (!facingForward) {
      return { group: 4, key: Math.hypot(p2.x - p1.x, p2.y - p1.y) };
    }
    if (Math.abs(p2.y - p1.y) < 1) {
      return { group: 1, key: Math.abs(p2.x - p1.x) };
    }
    if (p2.y > p1.y) {
      // Going DOWN: route bottom-most pin first so higher pins cleanly stack outside it
      return { group: 2, key: -p1.y };
    }
    // Going UP: route top-most pin first so lower pins cleanly stack outside it
    return { group: 3, key: p1.y };
  };

  const orderedEdges = [...visibleEdges].sort((a, b) => {
    const ca = classifyEdge(a);
    const cb = classifyEdge(b);
    if (ca.group !== cb.group) return ca.group - cb.group;
    return ca.key - cb.key;
  });

  const placedSegments = [];
  const netSharedTrunkX = new Map();

  // Check if a vertical channel at x overlaps another net's vertical segment over [yMin, yMax]
  const verticalLaneFree = (x, yMin, yMax, netKey, minGap = 9) => {
    const lo = Math.min(yMin, yMax) - 4;
    const hi = Math.max(yMin, yMax) + 4;
    for (let i = 0; i < placedSegments.length; i++) {
      const s = placedSegments[i];
      if (s.isH || s.netKey === netKey) continue;
      if (Math.abs(s.x1 - x) < minGap && hi > s.minY && lo < s.maxY) return false;
    }
    return true;
  };

  // Check if a horizontal channel at y overlaps another net's horizontal segment over [xMin, xMax]
  const horizontalLaneFree = (y, xMin, xMax, netKey, minGap = 9) => {
    const lo = Math.min(xMin, xMax) - 4;
    const hi = Math.max(xMin, xMax) + 4;
    for (let i = 0; i < placedSegments.length; i++) {
      const s = placedSegments[i];
      if (!s.isH || s.netKey === netKey) continue;
      if (Math.abs(s.y1 - y) < minGap && hi > s.minX && lo < s.maxX) return false;
    }
    return true;
  };

  const pickVerticalLane = (ideal, yMin, yMax, netKey, minBound = -Infinity, maxBound = Infinity) => {
    const tryX = (val) =>
      val >= minBound && val <= maxBound && verticalLaneFree(val, yMin, yMax, netKey, 9);
    if (tryX(ideal)) return ideal;
    for (let k = 1; k <= 16; k++) {
      if (tryX(ideal + k * 11)) return ideal + k * 11;
      if (tryX(ideal - k * 11)) return ideal - k * 11;
    }
    return Math.max(minBound, Math.min(maxBound, ideal));
  };

  const pickHorizontalLane = (ideal, xMin, xMax, netKey) => {
    if (horizontalLaneFree(ideal, xMin, xMax, netKey, 9)) return ideal;
    for (let k = 1; k <= 12; k++) {
      if (horizontalLaneFree(ideal - k * 10, xMin, xMax, netKey, 9)) return ideal - k * 10;
      if (horizontalLaneFree(ideal + k * 10, xMin, xMax, netKey, 9)) return ideal + k * 10;
    }
    return ideal;
  };

  // Precompute open horizontal & vertical corridor centerlines between blocks
  const blockTops = obstacles.map((o) => o.top).sort((a, b) => a - b);
  const blockBottoms = obstacles.map((o) => o.bottom).sort((a, b) => a - b);
  const corridorYs = [];
  for (let i = 0; i < blockBottoms.length; i++) {
    for (let j = 0; j < blockTops.length; j++) {
      if (blockTops[j] > blockBottoms[i] + 8) {
        corridorYs.push((blockBottoms[i] + blockTops[j]) / 2);
      }
    }
  }

  const results = {};

  orderedEdges.forEach((edge, idx) => {
    const pStart = portPositions[`${edge.fromNode}:${edge.fromPort}`];
    const pEnd = portPositions[`${edge.toNode}:${edge.toPort}`];
    if (!pStart || !pEnd) return;

    const fromNode = nodes.find((n) => n.id === edge.fromNode);
    const toNode = nodes.find((n) => n.id === edge.toNode);
    const fromPortMeta = fromNode ? getPortMeta(fromNode, edge.fromPort, moduleLibrary) : null;
    const toPortMeta = toNode ? getPortMeta(toNode, edge.toPort, moduleLibrary) : null;

    const startDir = (fromPortMeta?.side || 'right') === 'left' ? -1 : 1;
    const endDir = (toPortMeta?.side || 'left') === 'left' ? -1 : 1;

    const netKey = `${edge.fromNode}:${edge.fromPort}`;
    const isSharedNet = (netCounts.get(netKey) || 0) > 1;

    // Exit & entry points strictly outside the source and target padded obstacle rectangles
    const exitStart = { x: pStart.x + startDir * STUB, y: pStart.y };
    const exitEnd = { x: pEnd.x + endDir * STUB, y: pEnd.y };

    if (mode === 'direct') {
      const midX = (exitStart.x + exitEnd.x) / 2 + ((idx % 3) - 1) * 8;
      const pts = simplifyOrthoPoints([
        { x: pStart.x, y: pStart.y },
        { x: midX, y: pStart.y },
        { x: midX, y: pEnd.y },
        { x: pEnd.x, y: pEnd.y },
      ]);
      results[edge.id] = {
        points: pts,
        d: pointsToRoundedPath(pts, 4),
        midPoint: pts[Math.floor(pts.length / 2)] || { x: midX, y: (pStart.y + pEnd.y) / 2 },
      };
      return;
    }

    // Helper: validates interior points between exitStart and exitEnd against all padded obstacles,
    // without falsely penalizing the short exit/entry stubs touching fromNode/toNode!
    const validCandidates = [];
    const considerInterior = (interiorPts, trunkXForShare = null, scoreBias = 0) => {
      const cleanInterior = simplifyOrthoPoints(interiorPts);
      if (polylineHitsObstacles(cleanInterior, obstacles)) return;
      const fullPts = simplifyOrthoPoints([pStart, ...cleanInterior, pEnd]);
      const evalRes = evaluateOrthoRoute(fullPts, netKey, placedSegments, portDotList);
      validCandidates.push({
        ...evalRes,
        score: evalRes.score + scoreBias,
        trunkX: trunkXForShare,
      });
    };

    // ------------------------------------------------------------------
    // Family 1: 0-bend straight line (when facing pins align on Y)
    // ------------------------------------------------------------------
    const facingForward =
      (startDir === 1 && endDir === -1 && exitStart.x <= exitEnd.x + 2) ||
      (startDir === -1 && endDir === 1 && exitStart.x >= exitEnd.x - 2);

    if (facingForward && Math.abs(pStart.y - pEnd.y) < 1) {
      considerInterior([exitStart, exitEnd], null);
    }

    // ------------------------------------------------------------------
    // Family 2: Clean 2-bend H-V-H routes (Z-route for facing pins, C-route for same-side pins)
    // ------------------------------------------------------------------
    const midXCandidates = [];
    const sharedX = isSharedNet && netSharedTrunkX.has(netKey) ? netSharedTrunkX.get(netKey) : null;
    if (sharedX !== null) {
      midXCandidates.push({ x: sharedX, bias: -55 });
    }

    if (facingForward) {
      const loX = Math.min(exitStart.x, exitEnd.x);
      const hiX = Math.max(exitStart.x, exitEnd.x);
      const span = Math.max(1, hiX - loX);
      const laneStep = 12;
      // On wide gaps keep trunks nicely spaced off the block edge while preserving >=80px for stacking
      const startMargin = span > 100 ? Math.min(36, (span - 80) / 2) : 0;
      const preferredStart = startDir === 1 ? loX + startMargin : hiX - startMargin;

      const sampleXs = new Set();
      for (let x = loX; x <= hiX; x += laneStep) {
        sampleXs.add(Math.round(x));
      }
      sampleXs.add(Math.round(hiX));
      sampleXs.add(Math.round((loX + hiX) / 2));

      sampleXs.forEach((mx) => {
        // Gentle directional tie-breaker (max 35 pts, never overrides avoiding a 450-pt crossing)
        const distFromPreferred = Math.abs(mx - preferredStart);
        const dirBias = (distFromPreferred / span) * 35;
        midXCandidates.push({ x: mx, bias: dirBias });
      });
    } else if (startDir === 1 && endDir === 1) {
      // Right-to-right C-route (e.g., 3V3_ISO -> VCC2_ISO)
      const baseX = Math.max(exitStart.x, exitEnd.x) + 4;
      for (let k = 0; k <= 5; k++) {
        midXCandidates.push({ x: baseX + k * 12, bias: k * 4 });
      }
    } else if (startDir === -1 && endDir === -1) {
      // Left-to-left C-route (e.g., PWR_5V on left of host -> VIN_5V on left of dcdc)
      const baseX = Math.min(exitStart.x, exitEnd.x) - 4;
      for (let k = 0; k <= 5; k++) {
        midXCandidates.push({ x: baseX - k * 12, bias: k * 4 });
      }
    }

    midXCandidates.forEach(({ x: mx, bias }) => {
      const startSideOk = startDir === 1 ? mx >= exitStart.x - 1 : mx <= exitStart.x + 1;
      const endSideOk = endDir === 1 ? mx >= exitEnd.x - 1 : mx <= exitEnd.x + 1;
      if (!startSideOk || !endSideOk) return;
      considerInterior(
        [exitStart, { x: mx, y: exitStart.y }, { x: mx, y: exitEnd.y }, exitEnd],
        mx,
        bias
      );
    });

    // ------------------------------------------------------------------
    // Family 3: Clean 4-bend H-V-H-V-H routes (via open corridors, above/below source & target)
    // ------------------------------------------------------------------
    const fromObs = obstacles.find((o) => o.nodeId === edge.fromNode);
    const toObs = obstacles.find((o) => o.nodeId === edge.toNode);

    const startX =
      isSharedNet && netSharedTrunkX.has(netKey) &&
      (startDir === 1
        ? netSharedTrunkX.get(netKey) >= exitStart.x - 1
        : netSharedTrunkX.get(netKey) <= exitStart.x + 1)
        ? netSharedTrunkX.get(netKey)
        : pickVerticalLane(
            exitStart.x + startDir * 4,
            Math.min(pStart.y, pEnd.y),
            Math.max(pStart.y, pEnd.y),
            netKey,
            startDir === 1 ? exitStart.x : exitStart.x - 90,
            startDir === 1 ? exitStart.x + 90 : exitStart.x
          );

    const endX = pickVerticalLane(
      exitEnd.x + endDir * 4,
      Math.min(pStart.y, pEnd.y),
      Math.max(pStart.y, pEnd.y),
      netKey,
      endDir === 1 ? exitEnd.x : exitEnd.x - 90,
      endDir === 1 ? exitEnd.x + 90 : exitEnd.x
    );

    const rawCandidateYs = [
      ...corridorYs,
      ...(fromObs ? [fromObs.top - 10, fromObs.bottom + 10] : []),
      ...(toObs ? [toObs.top - 10, toObs.bottom + 10] : []),
      ...obstacles.flatMap((o) => [o.top - 10, o.bottom + 10]),
      Math.min(...obstacles.map((o) => o.top), pStart.y, pEnd.y) - 18,
      Math.max(...obstacles.map((o) => o.bottom), pStart.y, pEnd.y) + 18,
    ];

    // Deduplicate nearby Y candidates
    const uniqueYs = [];
    rawCandidateYs.forEach((y) => {
      if (!uniqueYs.some((u) => Math.abs(u - y) < 6)) uniqueYs.push(y);
    });

    uniqueYs.forEach((rawY) => {
      const laneY = pickHorizontalLane(rawY, startX, endX, netKey);
      considerInterior(
        [
          exitStart,
          { x: startX, y: exitStart.y },
          { x: startX, y: laneY },
          { x: endX, y: laneY },
          { x: endX, y: exitEnd.y },
          exitEnd,
        ],
        startX
      );
    });

    // Pick lowest-cost valid candidate
    let chosenPts = null;
    let chosenTrunkX = null;
    if (validCandidates.length > 0) {
      validCandidates.sort((a, b) => a.score - b.score);
      chosenPts = validCandidates[0].pts;
      chosenTrunkX = validCandidates[0].trunkX;
    }

    // ------------------------------------------------------------------
    // Family 4: Exact Hanan-grid shortest orthogonal path fallback (for complex multi-block mazes)
    // ------------------------------------------------------------------
    if (!chosenPts) {
      const extraXs = [
        startX,
        endX,
        ...obstacles.flatMap((o) => [o.left - 8, o.right + 8]),
      ];
      const extraYs = uniqueYs;
      const gridPath = hananGridRoute(exitStart, exitEnd, obstacles, extraXs, extraYs);
      if (gridPath) {
        chosenPts = simplifyOrthoPoints([pStart, ...gridPath, pEnd]);
      } else {
        // Last-resort direct elbow
        const midX = (exitStart.x + exitEnd.x) / 2;
        chosenPts = simplifyOrthoPoints([
          pStart,
          { x: midX, y: pStart.y },
          { x: midX, y: pEnd.y },
          pEnd,
        ]);
      }
    }

    // Record shared trunk X and placed segments for subsequent wires
    if (isSharedNet && !netSharedTrunkX.has(netKey) && chosenTrunkX !== null) {
      netSharedTrunkX.set(netKey, chosenTrunkX);
    }

    for (let i = 0; i < chosenPts.length - 1; i++) {
      const a = chosenPts[i];
      const b = chosenPts[i + 1];
      const isH = Math.abs(a.y - b.y) < 0.5;
      placedSegments.push({
        netKey,
        isH,
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        minX: Math.min(a.x, b.x),
        maxX: Math.max(a.x, b.x),
        minY: Math.min(a.y, b.y),
        maxY: Math.max(a.y, b.y),
      });
    }

    // Compute midpoint along the longest segment for EMC Joint badge placement
    let midPoint = chosenPts[Math.floor(chosenPts.length / 2)] || pStart;
    if (chosenPts.length >= 2) {
      let bestLen = -1;
      for (let i = 0; i < chosenPts.length - 1; i++) {
        const a = chosenPts[i];
        const b = chosenPts[i + 1];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len > bestLen) {
          bestLen = len;
          midPoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        }
      }
    }

    results[edge.id] = {
      points: chosenPts,
      d: pointsToRoundedPath(chosenPts, 2.5),
      midPoint,
    };
  });

  // Compute genuine schematic T-junction solder dots (vertices of degree >= 3 within the same net)
  const junctionDots = [];
  const netEdgeGroups = new Map();
  visibleEdges.forEach((edge) => {
    const netKey = `${edge.fromNode}:${edge.fromPort}`;
    if ((netCounts.get(netKey) || 0) < 2) return;
    if (!netEdgeGroups.has(netKey)) netEdgeGroups.set(netKey, []);
    netEdgeGroups.get(netKey).push(edge);
  });

  netEdgeGroups.forEach((groupEdges, netKey) => {
    const segs = [];
    const candidatePts = [];
    groupEdges.forEach((e) => {
      const r = results[e.id];
      if (!r || r.points.length < 2) return;
      for (let i = 0; i < r.points.length - 1; i++) {
        const a = r.points[i];
        const b = r.points[i + 1];
        if (Math.hypot(b.x - a.x, b.y - a.y) < 1) continue;
        segs.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y });
      }
      for (let i = 1; i < r.points.length - 1; i++) {
        candidatePts.push(r.points[i]);
      }
    });

    const firstEdge = groupEdges[0];
    const fromNode = nodes.find((n) => n.id === firstEdge.fromNode);
    const portMeta = fromNode ? getPortMeta(fromNode, firstEdge.fromPort, moduleLibrary) : null;
    const color = BUS_STYLES[portMeta?.bus || 'I2C']?.color || '#94a3b8';

    const seenKeys = new Set();
    candidatePts.forEach((pt) => {
      const k = `${Math.round(pt.x)}:${Math.round(pt.y)}`;
      if (seenKeys.has(k)) return;
      seenKeys.add(k);

      // Skip points right on top of a port dot
      if (portDotList.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 5)) return;

      const dirs = new Set();
      segs.forEach((s) => {
        const isH = Math.abs(s.ay - s.by) < 0.5;
        if (isH && Math.abs(pt.y - s.ay) < 1.5) {
          const minX = Math.min(s.ax, s.bx);
          const maxX = Math.max(s.ax, s.bx);
          if (pt.x >= minX - 1.5 && pt.x <= maxX + 1.5) {
            if (pt.x > minX + 2) dirs.add('L');
            if (pt.x < maxX - 2) dirs.add('R');
          }
        } else if (!isH && Math.abs(pt.x - s.ax) < 1.5) {
          const minY = Math.min(s.ay, s.by);
          const maxY = Math.max(s.ay, s.by);
          if (pt.y >= minY - 1.5 && pt.y <= maxY + 1.5) {
            if (pt.y > minY + 2) dirs.add('U');
            if (pt.y < maxY - 2) dirs.add('D');
          }
        }
      });

      if (dirs.size >= 3) {
        junctionDots.push({ x: pt.x, y: pt.y, color, netKey });
      }
    });
  });

  return { routes: results, junctionDots };
}

// ============================================================================
// 5. ARTIFACT GENERATORS (YAML, BOM CSV, LINUX DTS, PYTHON BRING-UP)
// ============================================================================

function generateArtifacts(sheetId, nodes, edges, moduleLibrary) {
  // 1. Sheet YAML
  const yamlLines = [
    `schema_version: "0.4"`,
    `sheet_id: "${sheetId}"`,
    `nodes:`,
  ];
  nodes.forEach((n) => {
    yamlLines.push(`  - id: "${n.id}"`);
    yamlLines.push(`    module: "${n.moduleId}"`);
    if (n.variant) yamlLines.push(`    extends_variant: "${n.variant}"`);
    if (n.i2cAddr) yamlLines.push(`    i2c_address: "${n.i2cAddr}"`);
    if (n.groundDomain) yamlLines.push(`    ground_domain: "${n.groundDomain}"`);
    yamlLines.push(`    position: { x: ${Math.round(n.x)}, y: ${Math.round(n.y)} }`);
    if (n.portSides && Object.keys(n.portSides).length > 0) {
      yamlLines.push(`    port_sides: ${JSON.stringify(n.portSides)}`);
    }
    if (Array.isArray(n.portOrder) && n.portOrder.length > 0) {
      yamlLines.push(`    port_order: [${n.portOrder.map((p) => `"${p}"`).join(', ')}]`);
    }
  });
  yamlLines.push(`connections:`);
  edges.forEach((e) => {
    const joint = e.jointMode && e.jointMode !== 'none' ? `, joint_mode: "${e.jointMode}"` : '';
    yamlLines.push(
      `  - { id: "${e.id}", from: "${e.fromNode}.${e.fromPort}", to: "${e.toNode}.${e.toPort}"${joint} }`
    );
  });

  // 2. Aggregated BOM CSV
  const bomMap = new Map();
  nodes.forEach((n) => {
    const mod = moduleLibrary[n.moduleId];
    (mod?.bom || []).forEach((item) => {
      const prev = bomMap.get(item.mpn);
      if (prev) {
        prev.qty += item.qty || 1;
        prev.refs.add(n.id);
      } else {
        bomMap.set(item.mpn, {
          mpn: item.mpn,
          mfr: item.mfr,
          desc: item.desc,
          qty: item.qty || 1,
          unitCost: item.unitCost || 0,
          refs: new Set([n.id]),
        });
      }
    });
  });
  const bomRows = ['MPN,Manufacturer,Description,Qty,Unit_USD,Ext_USD,Designators'];
  let totalCost = 0;
  bomMap.forEach((b) => {
    const ext = b.qty * b.unitCost;
    totalCost += ext;
    bomRows.push(
      `"${b.mpn}","${b.mfr}","${b.desc}",${b.qty},${b.unitCost.toFixed(2)},${ext.toFixed(2)},"${Array.from(b.refs).join(' ')}"`
    );
  });
  bomRows.push(`"TOTAL","","Estimated Board BOM","", "",${totalCost.toFixed(2)},""`);

  // 3. Linux Device Tree Overlay (.dts)
  const i2cDevices = nodes
    .map((n) => ({ node: n, mod: moduleLibrary[n.moduleId] }))
    .filter((x) => x.mod?.hasI2cAddress);

  const dtsLines = [
    `/dts-v1/;`,
    `/plugin/;`,
    ``,
    `/* Generated by SchemaBlock for sheet: ${sheetId} */`,
    `/ {`,
    `    compatible = "brcm,bcm2835";`,
    ``,
    `    fragment@0 {`,
    `        target = <&i2c1>;`,
    `        __overlay__ {`,
    `            #address-cells = <1>;`,
    `            #size-cells = <0>;`,
    `            status = "okay";`,
  ];
  i2cDevices.forEach(({ node, mod }) => {
    const addr = (node.i2cAddr || mod.defaultI2cAddr || '0x18').toLowerCase();
    const hexNum = addr.replace(/^0x/, '');
    const compat =
      mod.id === 'i2c_1wire_bridge'
        ? 'dallas,ds2482'
        : mod.id === 'bme280_sensor'
        ? 'bosch,bme280'
        : 'nxp,pca9548';
    dtsLines.push(
      `            ${node.id}@${hexNum} {`,
      `                compatible = "${compat}";`,
      `                reg = <${addr}>;`,
      `                status = "okay";`,
      `            };`
    );
  });
  dtsLines.push(`        };`, `    };`, `};`);

  // 4. Python Bring-up Script
  const pyLines = [
    `#!/usr/bin/env python3`,
    `"""SchemaBlock auto-generated Linux bring-up test for ${sheetId}."""`,
    `import smbus2`,
    ``,
    `I2C_BUS = 1`,
    `EXPECTED_DEVICES = {`,
  ];
  i2cDevices.forEach(({ node, mod }) => {
    const addr = node.i2cAddr || mod.defaultI2cAddr || '0x18';
    pyLines.push(`    ${addr}: "${mod.name} (${node.id})",`);
  });
  pyLines.push(
    `}`,
    ``,
    `def main():`,
    `    bus = smbus2.SMBus(I2C_BUS)`,
    `    print(f"Scanning /dev/i2c-{I2C_BUS} for SchemaBlock sheet '${sheetId}'...")`,
    `    for addr, label in EXPECTED_DEVICES.items():`,
    `        try:`,
    `            bus.write_quick(addr)`,
    `            print(f"  [PASS] Found {hex(addr)} -> {label}")`,
    `        except OSError:`,
    `            print(f"  [FAIL] Missing {hex(addr)} -> {label}")`,
    ``,
    `if __name__ == "__main__":`,
    `    main()`,
  );

  return {
    yaml: yamlLines.join('\n'),
    bom: bomRows.join('\n'),
    dts: dtsLines.join('\n'),
    py: pyLines.join('\n'),
  };
}

// ============================================================================
// 6. ZERO-DEPENDENCY ZIP WRITER/READER & BLOCK YAML/JSON SERIALIZERS
// ============================================================================

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createZipBlob(entries) {
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  entries.forEach(({ path, content }) => {
    const nameBytes = enc.encode(path);
    const dataBytes = content instanceof Uint8Array ? content : enc.encode(String(content ?? ''));
    const crc = crc32(dataBytes);

    // Local File Header (30 bytes + name)
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // Store (no compression)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    localParts.push(lh, dataBytes);

    // Central Directory Header (46 bytes + name)
    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);

    centralParts.push(ch);
    offset += lh.length + dataBytes.length;
  });

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
}

async function inflateRawBytes(compressedBytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot decompress DEFLATE ZIP archives.');
  }
  const stream = new Blob([compressedBytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

async function parseZipArrayBuffer(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);
  const dec = new TextDecoder('utf-8');

  // Locate End of Central Directory signature (0x06054b50)
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Invalid ZIP file: End of Central Directory not found.');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);
  const files = {};

  for (let i = 0; i < totalEntries; i++) {
    if (view.getUint32(cdOffset, true) !== 0x02014b50) break;
    const method = view.getUint16(cdOffset + 10, true);
    const compSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);

    const fileName = dec.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (fileName.endsWith('/')) continue;

    const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + compSize);

    let outBytes;
    if (method === 0) {
      outBytes = rawSlice;
    } else if (method === 8) {
      outBytes = await inflateRawBytes(rawSlice);
    } else {
      continue;
    }
    files[fileName] = dec.decode(outBytes);
  }

  return files;
}

function triggerFileDownload(contentOrBlob, filename, mimeType = 'text/plain;charset=utf-8') {
  const blob =
    contentOrBlob instanceof Blob ? contentOrBlob : new Blob([contentOrBlob], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function serializeModuleToYaml(mod) {
  const lines = [
    `schema_version: "0.4"`,
    `id: "${mod.id}"`,
    `name: "${mod.name}"`,
    `version: "${mod.version || '1.0.0'}"`,
    `category: "${mod.category || 'Custom Block'}"`,
    `description: "${(mod.description || '').replace(/"/g, '\\"')}"`,
    `default_ground: "${mod.defaultGround || 'GND_SYS'}"`,
  ];
  if (mod.isolatedBarrier) {
    lines.push(`isolated_barrier: true`);
    lines.push(`isolation_rating: "${mod.isolationRating || '2.5kV'}"`);
  }
  if (mod.hasI2cAddress) {
    lines.push(`has_i2c_address: true`);
    lines.push(`default_i2c_addr: "${mod.defaultI2cAddr || '0x40'}"`);
    if (Array.isArray(mod.validI2cAddrs) && mod.validI2cAddrs.length > 0) {
      lines.push(`valid_i2c_addrs: [${mod.validI2cAddrs.map((a) => `"${a}"`).join(', ')}]`);
    }
    if (mod.i2cStrapHint) lines.push(`i2c_strap_hint: "${mod.i2cStrapHint}"`);
  }
  if (Array.isArray(mod.tags) && mod.tags.length > 0) {
    lines.push(`tags: [${mod.tags.map((t) => `"${t}"`).join(', ')}]`);
  }
  lines.push(`ports:`);
  (mod.ports || []).forEach((p) => {
    lines.push(
      `  - { id: "${p.id}", label: "${p.label}", side: "${p.side || 'left'}", bus: "${p.bus || 'I2C'}", role: "${p.role || 'consumer'}", voltage: ${p.voltage ?? 3.3}, required: ${Boolean(p.required)}, isoSide: ${p.isoSide || 1} }`
    );
  });
  if (Array.isArray(mod.bom) && mod.bom.length > 0) {
    lines.push(`bom:`);
    mod.bom.forEach((b) => {
      lines.push(
        `  - { mpn: "${b.mpn}", mfr: "${b.mfr || ''}", desc: "${(b.desc || '').replace(/"/g, '\\"')}", qty: ${b.qty || 1}, unitCost: ${b.unitCost || 0} }`
      );
    });
  }
  return lines.join('\n') + '\n';
}

function parseSimpleYamlScalar(val) {
  const s = val.trim();
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(',').map((item) => parseSimpleYamlScalar(item));
  }
  if (s.startsWith('{') && s.endsWith('}')) {
    try {
      const jsonish = s.replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":');
      return JSON.parse(jsonish);
    } catch {
      return s;
    }
  }
  return s;
}

function parseBlockYaml(text) {
  const result = {};
  const lines = text.split(/\r?\n/);
  let currentListKey = null;

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+#.*$/, '');
    if (!line.trim() || line.trim().startsWith('#')) continue;

    const listMatch = line.match(/^\s+-\s+(.*)$/);
    if (listMatch && currentListKey) {
      if (!Array.isArray(result[currentListKey])) result[currentListKey] = [];
      result[currentListKey].push(parseSimpleYamlScalar(listMatch[1]));
      continue;
    }

    const kvMatch = line.match(/^([a-zA-Z0-9_]+)\s*:\s*(.*)$/);
    if (kvMatch) {
      const key = kvMatch[1];
      const rest = kvMatch[2].trim();
      if (!rest) {
        currentListKey = key;
        result[key] = [];
      } else {
        currentListKey = null;
        result[key] = parseSimpleYamlScalar(rest);
      }
    }
  }
  return result;
}

function slugifyId(text, fallback = 'sheet') {
  const slug = String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return slug || fallback;
}

function makeUniqueSheetId(base, existingSheets) {
  const stem = slugifyId(base, 'sheet');
  const existing = new Set((existingSheets || []).map((s) => s.id));
  if (!existing.has(stem)) return stem;
  let n = 2;
  while (existing.has(`${stem}_${n}`)) n += 1;
  return `${stem}_${n}`;
}

function normalizeImportedModule(raw, fallbackName = 'custom_block') {
  const id = slugifyId(raw.id || raw.module_id || fallbackName.replace(/\.(yaml|yml|json)$/i, ''), 'custom_block');
  const ports = Array.isArray(raw.ports) && raw.ports.length > 0
    ? raw.ports.map((p, idx) => ({
        id: p.id || `P${idx + 1}`,
        label: p.label || p.id || `Pin ${idx + 1}`,
        side: p.side === 'right' ? 'right' : 'left',
        bus: BUS_STYLES[p.bus] ? p.bus : 'I2C',
        role: p.role === 'provider' ? 'provider' : 'consumer',
        voltage: typeof p.voltage === 'number' ? p.voltage : 3.3,
        required: Boolean(p.required),
        isoSide: p.isoSide === 2 ? 2 : 1,
      }))
    : [
        { id: 'VCC', label: 'VCC (3.3V)', side: 'left', bus: 'POWER', role: 'consumer', voltage: 3.3, required: true, isoSide: 1 },
        { id: 'GND', label: 'GND', side: 'left', bus: 'GND', role: 'consumer', voltage: 0, required: true, isoSide: 1 },
        { id: 'I2C', label: 'I2C_BUS', side: 'right', bus: 'I2C', role: 'consumer', voltage: 3.3, required: false, isoSide: 1 },
      ];

  return {
    id,
    name: raw.name || id,
    version: raw.version || '1.0.0',
    category: raw.category || 'Custom Block',
    description: raw.description || 'User-imported hardware module.',
    defaultGround: raw.defaultGround || raw.default_ground || 'GND_SYS',
    isolatedBarrier: Boolean(raw.isolatedBarrier || raw.isolated_barrier),
    isolationRating: raw.isolationRating || raw.isolation_rating || '2.5kV',
    hasI2cAddress: Boolean(raw.hasI2cAddress || raw.has_i2c_address),
    defaultI2cAddr: raw.defaultI2cAddr || raw.default_i2c_addr || '0x40',
    validI2cAddrs: raw.validI2cAddrs || raw.valid_i2c_addrs || [],
    i2cStrapHint: raw.i2cStrapHint || raw.i2c_strap_hint || '',
    tags: Array.isArray(raw.tags) ? raw.tags : ['custom'],
    ports,
    bom: Array.isArray(raw.bom) ? raw.bom : [],
    docs: Array.isArray(raw.docs) ? raw.docs : [],
    related: Array.isArray(raw.related) ? raw.related : [],
    isCustom: true,
  };
}

function parseModuleFileText(text, fileName = 'custom_block.yaml') {
  const trimmed = text.trim();
  let parsed;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    parsed = JSON.parse(trimmed);
  } else {
    parsed = parseBlockYaml(trimmed);
  }
  const list = Array.isArray(parsed) ? parsed : [parsed];
  return list.map((item, i) =>
    normalizeImportedModule(item, list.length > 1 ? `${fileName}_${i + 1}` : fileName)
  );
}

// ============================================================================
// 7. MULTI-SHEET WORKSPACE HELPERS
// ============================================================================

const WORKSPACE_STORAGE_KEY = 'schemablock_workspace_v1';
const AUTO_BACKUPS_STORAGE_KEY = 'schemablock_auto_backups_v1';
const MAX_BROWSER_BACKUPS = 20;
const LOCAL_API_BASE = 'http://127.0.0.1:8765';

function loadBrowserBackups() {
  try {
    const raw = window.localStorage.getItem(AUTO_BACKUPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveBrowserBackups(list) {
  try {
    window.localStorage.setItem(
      AUTO_BACKUPS_STORAGE_KEY,
      JSON.stringify(list.slice(0, MAX_BROWSER_BACKUPS))
    );
  } catch {
    // If localStorage quota is tight, trim to the 8 most recent backups
    try {
      window.localStorage.setItem(AUTO_BACKUPS_STORAGE_KEY, JSON.stringify(list.slice(0, 8)));
    } catch {
      // Ignore unrecoverable storage errors
    }
  }
}

function computeWorkspaceFingerprint(projectName, sheets, customModules) {
  return JSON.stringify({
    projectName,
    sheets,
    customModules,
  });
}

function formatBackupTimestamp(isoStr) {
  if (!isoStr) return '';
  try {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return isoStr;
  }
}

async function fetchApiJson(path, options = {}, timeoutMs = 2500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${LOCAL_API_BASE}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || `HTTP ${res.status}`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function cloneSheet(sheet) {
  return {
    id: sheet.id,
    name: sheet.name,
    nodes: (sheet.nodes || []).map((n) => ({
      ...n,
      portSides: n.portSides ? { ...n.portSides } : undefined,
      portOrder: n.portOrder ? [...n.portOrder] : undefined,
    })),
    edges: (sheet.edges || []).map((e) => ({ ...e })),
  };
}

function cloneWorkspaceSnapshot(projectName, activeSheetId, sheets) {
  return {
    projectName,
    activeSheetId,
    sheets: sheets.map(cloneSheet),
  };
}

function createInitialWorkspace() {
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (Array.isArray(saved.sheets) && saved.sheets.length > 0) {
        const validActive = saved.sheets.some((s) => s.id === saved.activeSheetId)
          ? saved.activeSheetId
          : saved.sheets[0].id;
        return {
          projectName: saved.projectName || 'rpi_sensor_carrier',
          diskProjectSlug: saved.diskProjectSlug || null,
          isDemoProject: Boolean(saved.isDemoProject),
          activeSheetId: validActive,
          sheets: saved.sheets.map(cloneSheet),
          customModules:
            saved.customModules && typeof saved.customModules === 'object'
              ? saved.customModules
              : {},
        };
      }
    }
  } catch {
    // Fall back to default workspace if localStorage is unavailable
  }

  const starter = PRESETS.isolated_bus_valid;
  return {
    projectName: starter.name,
    diskProjectSlug: null,
    isDemoProject: true,
    activeSheetId: starter.sheetId,
    sheets: [
      {
        id: starter.sheetId,
        name: 'Isolated Sensor Bus',
        nodes: starter.nodes.map((n) => ({ ...n })),
        edges: starter.edges.map((e) => ({ ...e })),
      },
    ],
    customModules: {},
  };
}

// ============================================================================
// 8. MAIN REACT COMPONENT
// ============================================================================

export default function App() {
  const initialWs = useMemo(() => createInitialWorkspace(), []);
  const [projectName, setProjectName] = useState(initialWs.projectName);
  const [diskProjectSlug, setDiskProjectSlug] = useState(initialWs.diskProjectSlug);
  const [isDemoProject, setIsDemoProject] = useState(initialWs.isDemoProject);
  const [sheets, setSheets] = useState(initialWs.sheets);
  const [activeSheetId, setActiveSheetId] = useState(initialWs.activeSheetId);

  const [customModules, setCustomModules] = useState(initialWs.customModules);
  const [diskLibraryModules, setDiskLibraryModules] = useState({});
  const [apiStatus, setApiStatus] = useState('checking'); // 'checking' | 'connected' | 'offline'
  const [apiRepoRoot, setApiRepoRoot] = useState('');
  const [diskProjects, setDiskProjects] = useState([]);
  const [diskDemos, setDiskDemos] = useState([]);
  const [isSyncingDisk, setIsSyncingDisk] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [deletedSheetIds, setDeletedSheetIds] = useState([]);

  // Project & Demo Manager Modal state
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projectModalTab, setProjectModalTab] = useState('working'); // 'working' | 'demos'
  const [newProjNameInput, setNewProjNameInput] = useState('');
  const [cloneModalState, setCloneModalState] = useState(null); // { sourceName, sheets, customModules, activeSheetId }
  const [cloneNameInput, setCloneNameInput] = useState('');

  // Safety nets: delete confirmation & auto-backup recovery state
  const [deleteSheetModalTarget, setDeleteSheetModalTarget] = useState(null);
  const [backupsModalOpen, setBackupsModalOpen] = useState(false);
  const [backupsModalTab, setBackupsModalTab] = useState('browser'); // 'browser' | 'disk'
  const [browserBackups, setBrowserBackups] = useState(() => loadBrowserBackups());
  const [diskBackups, setDiskBackups] = useState([]);
  const [lastAutoBackupAt, setLastAutoBackupAt] = useState(null);
  const lastBackupFingerprintRef = useRef(
    computeWorkspaceFingerprint(initialWs.projectName, initialWs.sheets, initialWs.customModules)
  );

  // Selection, inspector, sidebar & canvas UI state
  const [selectedNodeId, setSelectedNodeId] = useState(initialWs.sheets[0]?.nodes?.[0]?.id || null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [inspectorTab, setInspectorTab] = useState('config');
  const [searchQuery, setSearchQuery] = useState('');
  const [catalogScope, setCatalogScope] = useState('all'); // 'all' | 'library' | 'project'
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [leftWidth, setLeftWidth] = useState(268);
  const [rightWidth, setRightWidth] = useState(376);
  const [routingMode, setRoutingMode] = useState('around'); // 'around' | 'direct'
  const [visibleLayers, setVisibleLayers] = useState({ power: true, ground: true, signal: true });
  const [collapsedSections, setCollapsedSections] = useState({
    overview: false,
    addressing: false,
    pins: false,
    docs: false,
  });
  const [draggedPinId, setDraggedPinId] = useState(null);

  const moduleLibrary = useMemo(
    () => buildMergedLibrary(diskLibraryModules, customModules),
    [diskLibraryModules, customModules]
  );

  const activeSheet = useMemo(
    () => sheets.find((s) => s.id === activeSheetId) || sheets[0],
    [sheets, activeSheetId]
  );
  const sheetId = activeSheet.id;
  const nodes = activeSheet.nodes;
  const edges = activeSheet.edges;

  const activeSheetIdRef = useRef(sheetId);
  activeSheetIdRef.current = sheetId;

  const setNodes = useCallback((updater) => {
    setHasUnsavedChanges(true);
    setSheets((prev) =>
      prev.map((s) =>
        s.id === activeSheetIdRef.current
          ? { ...s, nodes: typeof updater === 'function' ? updater(s.nodes) : updater }
          : s
      )
    );
  }, []);

  const setEdges = useCallback((updater) => {
    setHasUnsavedChanges(true);
    setSheets((prev) =>
      prev.map((s) =>
        s.id === activeSheetIdRef.current
          ? { ...s, edges: typeof updater === 'function' ? updater(s.edges) : updater }
          : s
      )
    );
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        WORKSPACE_STORAGE_KEY,
        JSON.stringify({
          projectName,
          diskProjectSlug,
          isDemoProject,
          activeSheetId: sheetId,
          sheets,
          customModules,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }, [projectName, diskProjectSlug, isDemoProject, sheetId, sheets, customModules]);

  // Project / sheet inline rename state
  const [editingProjectName, setEditingProjectName] = useState(false);
  const [projectNameDraft, setProjectNameDraft] = useState(projectName);
  const [renamingSheetId, setRenamingSheetId] = useState(null);
  const [renameDraft, setRenameDraft] = useState('');
  const renameCommitLockRef = useRef(false);

  // Output drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState('yaml');
  const [copiedKey, setCopiedKey] = useState(null);

  // Canvas viewport, drag & draft wire
  const [viewport, setViewport] = useState({ x: 40, y: 40, zoom: 0.9 });
  const [dragState, setDragState] = useState(null);
  const [draftWire, setDraftWire] = useState(null);

  // DOM measurement refs
  const canvasRef = useRef(null);
  const worldRef = useRef(null);
  const nodeRefs = useRef(new Map());
  const portDotRefs = useRef(new Map());
  const [portPositions, setPortPositions] = useState({});
  const [nodeSizes, setNodeSizes] = useState({});

  // Undo / Redo history
  const [history, setHistory] = useState({ past: [], future: [] });
  const stateRef = useRef({ projectName, activeSheetId: sheetId, sheets });
  stateRef.current = { projectName, activeSheetId: sheetId, sheets };
  const dragMovedRef = useRef(false);

  // Toast notification
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 5000);
  }, []);

  const zipInputRef = useRef(null);
  const blockInputRef = useRef(null);

  const fullWorkspaceRef = useRef({
    projectName,
    diskProjectSlug,
    isDemoProject,
    activeSheetId: sheetId,
    sheets,
    customModules,
    hasUnsavedChanges,
    apiStatus,
  });
  fullWorkspaceRef.current = {
    projectName,
    diskProjectSlug,
    isDemoProject,
    activeSheetId: sheetId,
    sheets,
    customModules,
    hasUnsavedChanges,
    apiStatus,
  };

  const fetchDiskBackups = useCallback(async (slug) => {
    if (!slug) {
      setDiskBackups([]);
      return;
    }
    try {
      const res = await fetchApiJson(
        `/api/projects/${encodeURIComponent(slug)}/backups`,
        { method: 'GET' },
        2500
      );
      setDiskBackups(Array.isArray(res.backups) ? res.backups : []);
    } catch {
      setDiskBackups([]);
    }
  }, []);

  const recordBackupSnapshot = useCallback(
    (reason = 'Auto-save', { force = false, pushToDisk = false } = {}) => {
      const cur = fullWorkspaceRef.current;
      const fp = computeWorkspaceFingerprint(cur.projectName, cur.sheets, cur.customModules);
      if (!force && fp === lastBackupFingerprintRef.current) {
        return null;
      }

      const nowIso = new Date().toISOString();
      const blockCount = cur.sheets.reduce((acc, s) => acc + (s.nodes?.length || 0), 0);
      const wireCount = cur.sheets.reduce((acc, s) => acc + (s.edges?.length || 0), 0);
      const snapshot = {
        id: `bkp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowIso,
        reason,
        projectName: cur.projectName,
        diskProjectSlug: cur.diskProjectSlug,
        isDemoProject: cur.isDemoProject,
        activeSheetId: cur.activeSheetId,
        sheets: cur.sheets.map(cloneSheet),
        customModules: { ...cur.customModules },
        sheetCount: cur.sheets.length,
        blockCount,
        wireCount,
        fingerprint: fp,
      };

      lastBackupFingerprintRef.current = fp;
      setLastAutoBackupAt(nowIso);
      setBrowserBackups((prev) => {
        const next = [snapshot, ...prev.filter((b) => b.id !== snapshot.id)].slice(
          0,
          MAX_BROWSER_BACKUPS
        );
        saveBrowserBackups(next);
        return next;
      });

      if (
        pushToDisk &&
        cur.apiStatus === 'connected' &&
        !cur.isDemoProject &&
        cur.diskProjectSlug
      ) {
        fetchApiJson(
          `/api/projects/${encodeURIComponent(cur.diskProjectSlug)}/backups`,
          {
            method: 'POST',
            body: JSON.stringify({
              reason,
              projectName: cur.projectName,
              activeSheetId: cur.activeSheetId,
              sheets: snapshot.sheets,
              customModules: snapshot.customModules,
            }),
          },
          2500
        )
          .then(() => fetchDiskBackups(cur.diskProjectSlug))
          .catch(() => {
            // Silent fallback: browser backup already succeeded
          });
      }

      return snapshot;
    },
    [fetchDiskBackups]
  );

  // Debounced auto-backup 6 seconds after edits (persists across refreshes & pushes to disk .backups/)
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const timer = setTimeout(() => {
      recordBackupSnapshot('Auto-save', { force: false, pushToDisk: true });
    }, 6000);
    return () => clearTimeout(timer);
  }, [hasUnsavedChanges, projectName, sheets, customModules, recordBackupSnapshot]);

  // Safety net on tab close/refresh: snapshot unsaved edits immediately & prompt browser confirmation
  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (!fullWorkspaceRef.current.hasUnsavedChanges) return;
      recordBackupSnapshot('Before page refresh', { force: false, pushToDisk: false });
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [recordBackupSnapshot]);

  // Keep disk backups list synced when connected on a working disk project
  useEffect(() => {
    if (apiStatus === 'connected' && !isDemoProject && diskProjectSlug) {
      fetchDiskBackups(diskProjectSlug);
    } else {
      setDiskBackups([]);
    }
  }, [apiStatus, isDemoProject, diskProjectSlug, fetchDiskBackups]);

  const pushUndoSnapshot = useCallback((customSnap = null) => {
    const snap =
      customSnap ||
      cloneWorkspaceSnapshot(
        stateRef.current.projectName,
        stateRef.current.activeSheetId,
        stateRef.current.sheets
      );
    setHistory((h) => ({
      past: [...h.past.slice(-49), snap],
      future: [],
    }));
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      const current = cloneWorkspaceSnapshot(
        stateRef.current.projectName,
        stateRef.current.activeSheetId,
        stateRef.current.sheets
      );
      setProjectName(previous.projectName);
      setSheets(previous.sheets);
      setActiveSheetId(previous.activeSheetId);
      setSelectedEdgeId(null);
      return {
        past: h.past.slice(0, -1),
        future: [current, ...h.future.slice(0, 49)],
      };
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      const current = cloneWorkspaceSnapshot(
        stateRef.current.projectName,
        stateRef.current.activeSheetId,
        stateRef.current.sheets
      );
      setProjectName(next.projectName);
      setSheets(next.sheets);
      setActiveSheetId(next.activeSheetId);
      setSelectedEdgeId(null);
      return {
        past: [...h.past.slice(-49), current],
        future: h.future.slice(1),
      };
    });
  }, []);

  // Sheet ERC summary dots
  const sheetStatuses = useMemo(() => {
    const map = {};
    sheets.forEach((s) => {
      const res = runErcEngine(s.nodes, s.edges, moduleLibrary);
      map[s.id] =
        res.errors.length > 0
          ? 'error'
          : res.intentionalJoints.length > 0
          ? 'warn'
          : 'ok';
    });
    return map;
  }, [sheets, moduleLibrary]);

  // Active sheet ERC
  const erc = useMemo(
    () => runErcEngine(nodes, edges, moduleLibrary),
    [nodes, edges, moduleLibrary]
  );

  // Visible wires
  const visibleEdges = useMemo(
    () =>
      edges.filter((edge) => {
        const layer = getEdgeLayer(edge, nodes, moduleLibrary);
        return visibleLayers[layer];
      }),
    [edges, nodes, moduleLibrary, visibleLayers]
  );

  // Track ports that have hidden wires (so we can display an amber indicator ring)
  const hiddenConnectedPorts = useMemo(() => {
    const hiddenSet = new Set();
    edges.forEach((edge) => {
      const layer = getEdgeLayer(edge, nodes, moduleLibrary);
      if (!visibleLayers[layer]) {
        hiddenSet.add(`${edge.fromNode}:${edge.fromPort}`);
        hiddenSet.add(`${edge.toNode}:${edge.toPort}`);
      }
    });
    return hiddenSet;
  }, [edges, nodes, moduleLibrary, visibleLayers]);

  // Measure port dot centers and node dimensions in world coordinates
  const measureGeometry = useCallback(() => {
    const worldEl = worldRef.current;
    if (!worldEl) return;
    const worldRect = worldEl.getBoundingClientRect();
    const z = viewport.zoom || 1;

    const nextPorts = {};
    portDotRefs.current.forEach((el, key) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      nextPorts[key] = {
        x: (r.left + r.width / 2 - worldRect.left) / z,
        y: (r.top + r.height / 2 - worldRect.top) / z,
      };
    });

    const nextSizes = {};
    nodeRefs.current.forEach((el, id) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      nextSizes[id] = { width: r.width / z, height: r.height / z };
    });

    setPortPositions(nextPorts);
    setNodeSizes(nextSizes);
  }, [viewport.zoom]);

  useLayoutEffect(() => {
    measureGeometry();
    let raf2 = null;
    const raf1 = requestAnimationFrame(() => {
      measureGeometry();
      raf2 = requestAnimationFrame(measureGeometry);
    });
    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => measureGeometry());
      nodeRefs.current.forEach((el) => {
        if (el) ro.observe(el);
      });
    }
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2 !== null) cancelAnimationFrame(raf2);
      if (ro) ro.disconnect();
    };
  }, [
    nodes,
    edges,
    moduleLibrary,
    sheetId,
    leftCollapsed,
    rightCollapsed,
    leftWidth,
    rightWidth,
    measureGeometry,
  ]);

  // Compute obstacle-aware 90° schematic routes and same-net solder junction dots
  const { routes: edgeRoutes, junctionDots } = useMemo(
    () =>
      routeAllVisibleEdges(
        visibleEdges,
        nodes,
        portPositions,
        nodeSizes,
        moduleLibrary,
        routingMode
      ),
    [visibleEdges, nodes, portPositions, nodeSizes, moduleLibrary, routingMode]
  );

  // Zoom to extents
  const zoomToExtents = useCallback(
    (targetNodes = null) => {
      const list = targetNodes || nodes;
      const canvasEl = canvasRef.current;
      if (!canvasEl || list.length === 0) {
        setViewport({ x: 40, y: 40, zoom: 0.9 });
        return;
      }
      const rect = canvasEl.getBoundingClientRect();
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      list.forEach((n) => {
        const sz = nodeSizes[n.id] || { width: 252, height: 155 };
        minX = Math.min(minX, n.x);
        minY = Math.min(minY, n.y);
        maxX = Math.max(maxX, n.x + sz.width);
        maxY = Math.max(maxY, n.y + sz.height);
      });
      const pad = 70;
      const contentW = Math.max(200, maxX - minX + pad * 2);
      const contentH = Math.max(160, maxY - minY + pad * 2);
      const z = Math.max(0.35, Math.min(1.25, Math.min(rect.width / contentW, rect.height / contentH)));
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      setViewport({
        x: rect.width / 2 - cx * z,
        y: rect.height / 2 - cy * z,
        zoom: z,
      });
    },
    [nodes, nodeSizes]
  );

  // Initial fit once mounted
  useEffect(() => {
    const t = setTimeout(() => zoomToExtents(), 80);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard shortcuts (F = Fit, Ctrl+Z = Undo, Ctrl+Y / Ctrl+Shift+Z = Redo, Delete/Backspace = delete selected)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        handleRedo();
      } else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        zoomToExtents();
      } else if (e.key === 'Escape') {
        setDraftWire(null);
        setSelectedEdgeId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, zoomToExtents]);

  // Global mouse move / up for panning, dragging blocks, resizing sidebars, and drawing draft wires
  useEffect(() => {
    if (!dragState && !draftWire) return;

    const onMouseMove = (e) => {
      if (dragState?.type === 'pan') {
        setViewport((v) => ({
          ...v,
          x: dragState.origX + (e.clientX - dragState.startX),
          y: dragState.origY + (e.clientY - dragState.startY),
        }));
      } else if (dragState?.type === 'node') {
        const dx = (e.clientX - dragState.startX) / (viewport.zoom || 1);
        const dy = (e.clientY - dragState.startY) / (viewport.zoom || 1);
        if (Math.hypot(dx, dy) > 2) dragMovedRef.current = true;
        setNodes((prev) =>
          prev.map((n) =>
            n.id === dragState.nodeId
              ? { ...n, x: Math.round(dragState.origX + dx), y: Math.round(dragState.origY + dy) }
              : n
          )
        );
      } else if (dragState?.type === 'resize-left') {
        const nextW = Math.max(210, Math.min(420, dragState.origW + (e.clientX - dragState.startX)));
        setLeftWidth(nextW);
      } else if (dragState?.type === 'resize-right') {
        const nextW = Math.max(290, Math.min(560, dragState.origW - (e.clientX - dragState.startX)));
        setRightWidth(nextW);
      }

      if (draftWire && worldRef.current) {
        const worldRect = worldRef.current.getBoundingClientRect();
        const z = viewport.zoom || 1;
        setDraftWire((dw) =>
          dw
            ? {
                ...dw,
                currX: (e.clientX - worldRect.left) / z,
                currY: (e.clientY - worldRect.top) / z,
              }
            : null
        );
      }
    };

    const onMouseUp = () => {
      if (dragState?.type === 'node' && dragMovedRef.current && dragState.preDragSnap) {
        pushUndoSnapshot(dragState.preDragSnap);
      }
      dragMovedRef.current = false;
      setDragState(null);
      setDraftWire(null);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [dragState, draftWire, viewport.zoom, setNodes, pushUndoSnapshot]);

  // Sheet CRUD actions
  const switchSheet = (targetId) => {
    const target = sheets.find((s) => s.id === targetId);
    if (!target) return;
    setActiveSheetId(target.id);
    setSelectedNodeId(target.nodes[0]?.id || null);
    setSelectedEdgeId(null);
    setTimeout(() => zoomToExtents(target.nodes), 60);
  };

  const createBlankSheet = () => {
    pushUndoSnapshot();
    const nextNum = sheets.length + 1;
    const newId = makeUniqueSheetId(`sheet_${nextNum}`, sheets);
    const newSheet = { id: newId, name: `Sheet ${nextNum}`, nodes: [], edges: [] };
    setSheets((prev) => [...prev, newSheet]);
    setActiveSheetId(newId);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setHasUnsavedChanges(true);
    setViewport({ x: 40, y: 40, zoom: 0.9 });
    showToast(`Created new blank sheet "${newSheet.name}"`);
  };

  const duplicateSheet = (targetId) => {
    const orig = sheets.find((s) => s.id === targetId);
    if (!orig) return;
    pushUndoSnapshot();
    const newId = makeUniqueSheetId(`${orig.id}_copy`, sheets);
    const copy = { ...cloneSheet(orig), id: newId, name: `${orig.name} Copy` };
    setSheets((prev) => [...prev, copy]);
    setActiveSheetId(newId);
    setSelectedNodeId(copy.nodes[0]?.id || null);
    setSelectedEdgeId(null);
    setHasUnsavedChanges(true);
    showToast(`Duplicated "${orig.name}" as "${copy.name}"`);
  };

  const requestDeleteSheet = (targetId) => {
    const target = sheets.find((s) => s.id === targetId);
    if (!target) return;
    setDeleteSheetModalTarget({
      id: target.id,
      name: target.name,
      nodeCount: target.nodes?.length || 0,
      edgeCount: target.edges?.length || 0,
      isOnlySheet: sheets.length <= 1,
    });
  };

  const executeDeleteSheet = (targetId) => {
    const target = sheets.find((s) => s.id === targetId);
    setDeleteSheetModalTarget(null);
    if (!target) return;

    // Always capture a recovery snapshot before deleting/clearing a sheet
    recordBackupSnapshot(`Before deleting "${target.name}"`, {
      force: true,
      pushToDisk: true,
    });
    pushUndoSnapshot();
    setDeletedSheetIds((prev) => [...prev, target.id]);
    setHasUnsavedChanges(true);
    if (sheets.length <= 1) {
      const fresh = { id: 'sheet_1', name: 'Sheet 1', nodes: [], edges: [] };
      setSheets([fresh]);
      setActiveSheetId(fresh.id);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      showToast(`Cleared "${target.name}" — backup saved (Undo with Ctrl+Z)`);
      return;
    }
    const idx = sheets.findIndex((s) => s.id === targetId);
    const remaining = sheets.filter((s) => s.id !== targetId);
    const nextActive = targetId === sheetId ? remaining[Math.max(0, idx - 1)] : activeSheet;
    setSheets(remaining);
    setActiveSheetId(nextActive.id);
    setSelectedNodeId(nextActive.nodes[0]?.id || null);
    setSelectedEdgeId(null);
    if (targetId === sheetId) {
      setTimeout(() => zoomToExtents(nextActive.nodes), 60);
    }
    showToast(`Deleted sheet "${target.name}" — backup saved (Undo with Ctrl+Z)`);
  };

  const restoreFromBackupSnapshot = (snapshot, sourceLabel = 'browser backup') => {
    if (!snapshot || !Array.isArray(snapshot.sheets) || snapshot.sheets.length === 0) {
      showToast('Backup snapshot is empty or invalid.', 'error');
      return;
    }
    // Protect current workspace before overwriting it with the restored backup
    recordBackupSnapshot('Before restoring backup', { force: true, pushToDisk: false });
    pushUndoSnapshot();

    const restoredCustom =
      snapshot.customModules && typeof snapshot.customModules === 'object'
        ? { ...snapshot.customModules }
        : {};
    const mergedLib = buildMergedLibrary(diskLibraryModules, restoredCustom);
    const restoredSheets = snapshot.sheets.map((s) =>
      normalizeSheetEdgesForLibrary(cloneSheet(s), mergedLib)
    );
    const nextActive =
      restoredSheets.find((s) => s.id === snapshot.activeSheetId) || restoredSheets[0];

    setCustomModules(restoredCustom);
    setProjectName(snapshot.projectName || projectName);
    if (snapshot.diskProjectSlug !== undefined) {
      setDiskProjectSlug(snapshot.diskProjectSlug);
    }
    if (snapshot.isDemoProject !== undefined) {
      setIsDemoProject(Boolean(snapshot.isDemoProject));
    }
    setSheets(restoredSheets);
    setActiveSheetId(nextActive.id);
    setSelectedNodeId(nextActive.nodes[0]?.id || null);
    setSelectedEdgeId(null);
    setHasUnsavedChanges(true);
    setBackupsModalOpen(false);
    setTimeout(() => zoomToExtents(nextActive.nodes), 60);
    showToast(
      `Restored "${snapshot.projectName || 'workspace'}" from ${sourceLabel} (${formatBackupTimestamp(
        snapshot.timestamp
      )})`
    );
  };

  const handleRestoreDiskBackup = async (slug, backupId) => {
    if (!slug || !backupId) return;
    setIsSyncingDisk(true);
    try {
      const res = await fetchApiJson(
        `/api/projects/${encodeURIComponent(slug)}/backups/${encodeURIComponent(backupId)}`,
        { method: 'GET' },
        4000
      );
      restoreFromBackupSnapshot(
        {
          ...res.backup,
          diskProjectSlug: slug,
          isDemoProject: false,
        },
        `projects/${slug}/.backups/`
      );
    } catch (err) {
      showToast(`Failed to restore disk backup: ${err.message}`, 'error');
    } finally {
      setIsSyncingDisk(false);
    }
  };

  const deleteBrowserBackup = (backupId) => {
    setBrowserBackups((prev) => {
      const next = prev.filter((b) => b.id !== backupId);
      saveBrowserBackups(next);
      return next;
    });
  };

  const commitRenameSheet = (targetId) => {
    if (renameCommitLockRef.current) return;
    renameCommitLockRef.current = true;
    setTimeout(() => {
      renameCommitLockRef.current = false;
    }, 50);

    const trimmed = renameDraft.trim();
    setRenamingSheetId(null);
    if (!trimmed) return;
    const orig = sheets.find((s) => s.id === targetId);
    if (!orig || orig.name === trimmed) return;
    pushUndoSnapshot();
    const otherSheets = sheets.filter((s) => s.id !== targetId);
    const nextId = makeUniqueSheetId(trimmed, otherSheets);
    if (nextId !== targetId) {
      setDeletedSheetIds((prev) => [...prev, targetId]);
    }
    setHasUnsavedChanges(true);
    setSheets((prev) =>
      prev.map((s) => (s.id === targetId ? { ...s, id: nextId, name: trimmed } : s))
    );
    if (activeSheetId === targetId) setActiveSheetId(nextId);
    showToast(`Renamed sheet to "${trimmed}" (${nextId}.yaml)`);
  };

  // Node & wire mutations
  const addModuleToCanvas = (moduleId) => {
    const mod = moduleLibrary[moduleId];
    if (!mod) return;
    pushUndoSnapshot();
    const basePrefix = `n_${moduleId.split('_')[0]}`;
    let idx = nodes.length + 1;
    let newId = `${basePrefix}_${idx}`;
    while (nodes.some((n) => n.id === newId)) {
      idx++;
      newId = `${basePrefix}_${idx}`;
    }
    const offset = (nodes.length % 5) * 36;
    const newNode = {
      id: newId,
      moduleId,
      x: 160 + offset,
      y: 120 + offset,
      variant: mod.variants?.[0]?.id,
      i2cAddr: mod.hasI2cAddress ? mod.defaultI2cAddr : undefined,
      groundDomain: mod.defaultGround || 'GND_SYS',
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(newId);
    setSelectedEdgeId(null);
    setInspectorTab('config');
  };

  const deleteNode = (nodeId) => {
    pushUndoSnapshot();
    setNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setEdges((prev) => prev.filter((e) => e.fromNode !== nodeId && e.toNode !== nodeId));
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  };

  const updateNodeConfig = (nodeId, patch) => {
    pushUndoSnapshot();
    setNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)));
  };

  const swapRelatedBlock = (nodeId, newModuleId) => {
    const oldNode = nodes.find((n) => n.id === nodeId);
    const newMod = moduleLibrary[newModuleId];
    if (!oldNode || !newMod) return;
    pushUndoSnapshot();

    // Map old ports to new ports by matching ID or bus+role
    const oldMod = moduleLibrary[oldNode.moduleId];
    const portMap = {};
    (oldMod?.ports || []).forEach((op) => {
      const exact = newMod.ports.find((np) => np.id === op.id);
      if (exact) {
        portMap[op.id] = exact.id;
      } else {
        const byBus = newMod.ports.find(
          (np) => np.bus === op.bus && np.role === op.role && !Object.values(portMap).includes(np.id)
        );
        if (byBus) portMap[op.id] = byBus.id;
      }
    });

    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId
          ? {
              ...n,
              moduleId: newModuleId,
              i2cAddr: newMod.hasI2cAddress ? n.i2cAddr || newMod.defaultI2cAddr : undefined,
              variant: newMod.variants?.[0]?.id,
              portSides: undefined,
              portOrder: undefined,
            }
          : n
      )
    );
    setEdges((prev) =>
      prev
        .map((e) => {
          let next = { ...e };
          if (e.fromNode === nodeId) {
            if (!portMap[e.fromPort]) return null;
            next.fromPort = portMap[e.fromPort];
          }
          if (e.toNode === nodeId) {
            if (!portMap[e.toPort]) return null;
            next.toPort = portMap[e.toPort];
          }
          return next;
        })
        .filter(Boolean)
    );
    showToast(`Swapped ${oldNode.id} to ${newMod.name}`);
  };

  const startWireFromPort = (e, nodeId, portId, bus) => {
    e.stopPropagation();
    const p = portPositions[`${nodeId}:${portId}`];
    if (!p) return;
    setDraftWire({
      fromNode: nodeId,
      fromPort: portId,
      bus,
      startX: p.x,
      startY: p.y,
      currX: p.x,
      currY: p.y,
    });
  };

  const finishWireOnPort = (e, targetNodeId, targetPortId) => {
    e.stopPropagation();
    if (!draftWire) return;
    if (draftWire.fromNode === targetNodeId && draftWire.fromPort === targetPortId) {
      setDraftWire(null);
      return;
    }
    const exists = edges.some(
      (ed) =>
        (ed.fromNode === draftWire.fromNode &&
          ed.fromPort === draftWire.fromPort &&
          ed.toNode === targetNodeId &&
          ed.toPort === targetPortId) ||
        (ed.toNode === draftWire.fromNode &&
          ed.toPort === draftWire.fromPort &&
          ed.fromNode === targetNodeId &&
          ed.fromPort === targetPortId)
    );
    if (!exists) {
      pushUndoSnapshot();
      const newEdge = {
        id: `e_${Date.now().toString(36)}`,
        fromNode: draftWire.fromNode,
        fromPort: draftWire.fromPort,
        toNode: targetNodeId,
        toPort: targetPortId,
      };
      setEdges((prev) => [...prev, newEdge]);
      setSelectedEdgeId(newEdge.id);
    }
    setDraftWire(null);
  };

  const deleteEdge = (edgeId) => {
    pushUndoSnapshot();
    setEdges((prev) => prev.filter((e) => e.id !== edgeId));
    if (selectedEdgeId === edgeId) setSelectedEdgeId(null);
  };

  const updateEdgeJoint = (edgeId, jointMode) => {
    pushUndoSnapshot();
    setEdges((prev) =>
      prev.map((e) =>
        e.id === edgeId ? { ...e, jointMode: jointMode === 'none' ? undefined : jointMode } : e
      )
    );
  };

  // Pin side & drag-and-drop ordering
  const movePinSide = (nodeId, portId, targetSide) => {
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return;
    pushUndoSnapshot();
    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId
          ? { ...n, portSides: { ...(n.portSides || {}), [portId]: targetSide } }
          : n
      )
    );
  };

  const movePinStep = (nodeId, portId, side, delta) => {
    const node = nodes.find((n) => n.id === nodeId);
    const mod = node ? moduleLibrary[node.moduleId] : null;
    if (!node || !mod) return;
    const eff = getEffectivePorts(node, mod);
    const sideIds = eff.filter((p) => p.side === side).map((p) => p.id);
    const otherIds = eff.filter((p) => p.side !== side).map((p) => p.id);
    const idx = sideIds.indexOf(portId);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= sideIds.length) return;
    const reordered = [...sideIds];
    [reordered[idx], reordered[nextIdx]] = [reordered[nextIdx], reordered[idx]];
    pushUndoSnapshot();
    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId ? { ...n, portOrder: [...reordered, ...otherIds] } : n
      )
    );
  };

  const dropPinOnto = (nodeId, draggedId, targetSide, beforePortId = null) => {
    if (!draggedId || draggedId === beforePortId) return;
    const node = nodes.find((n) => n.id === nodeId);
    const mod = node ? moduleLibrary[node.moduleId] : null;
    if (!node || !mod) return;
    const eff = getEffectivePorts(node, mod);
    const nextSides = { ...(node.portSides || {}), [draggedId]: targetSide };
    const updatedPorts = eff.map((p) => ({
      ...p,
      side: nextSides[p.id] || p.side,
    }));

    const targetSideIds = updatedPorts
      .filter((p) => p.side === targetSide && p.id !== draggedId)
      .map((p) => p.id);
    const otherSideIds = updatedPorts
      .filter((p) => p.side !== targetSide && p.id !== draggedId)
      .map((p) => p.id);

    if (beforePortId && targetSideIds.includes(beforePortId)) {
      const idx = targetSideIds.indexOf(beforePortId);
      targetSideIds.splice(idx, 0, draggedId);
    } else {
      targetSideIds.push(draggedId);
    }

    pushUndoSnapshot();
    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId
          ? { ...n, portSides: nextSides, portOrder: [...targetSideIds, ...otherSideIds] }
          : n
      )
    );
  };

  const resetPinLayout = (nodeId) => {
    pushUndoSnapshot();
    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId ? { ...n, portSides: undefined, portOrder: undefined } : n
      )
    );
  };

  // Project ZIP Export / Import & Block YAML/JSON Export / Import
  const handleExportProjectZip = () => {
    try {
      const projSlug = slugifyId(projectName, 'schemablock_project');
      const allUsedModuleIds = Array.from(
        new Set(sheets.flatMap((s) => s.nodes.map((n) => n.moduleId)))
      );
      const bundledCustomModules = { ...customModules };

      const projectPayload = {
        format: 'schemablock-project',
        schema_version: '0.4',
        exported_at: new Date().toISOString(),
        projectName,
        activeSheetId: sheetId,
        sheets,
        customModules: bundledCustomModules,
      };

      const zipEntries = [
        { path: 'project.json', content: JSON.stringify(projectPayload, null, 2) + '\n' },
      ];

      sheets.forEach((s) => {
        const sheetOut = generateArtifacts(s.id, s.nodes, s.edges, moduleLibrary);
        zipEntries.push(
          { path: `sheets/${s.id}.yaml`, content: sheetOut.yaml + '\n' },
          { path: `build/bom/${s.id}_bom.csv`, content: sheetOut.bom + '\n' },
          { path: `build/linux/${s.id}.dts`, content: sheetOut.dts + '\n' },
          { path: `build/linux/${s.id}_bringup.py`, content: sheetOut.py + '\n' }
        );
      });

      Object.values(bundledCustomModules).forEach((mod) => {
        zipEntries.push({
          path: `local_modules/${mod.id}.yaml`,
          content: serializeModuleToYaml(mod),
        });
      });

      allUsedModuleIds.forEach((mid) => {
        const mod = moduleLibrary[mid];
        if (mod && !bundledCustomModules[mid]) {
          zipEntries.push({
            path: `library_snapshot/${mod.id}.yaml`,
            content: serializeModuleToYaml(mod),
          });
        }
      });

      zipEntries.push({
        path: 'README.md',
        content: [
          `# SchemaBlock Project: ${projectName}`,
          ``,
          `Unzip this folder into \`projects/${projSlug}/\` inside your SchemaBlock repository,`,
          `or re-import this \`.zip\` directly in the SchemaBlock web editor.`,
          ``,
          `## Working Project Structure`,
          `- \`project.json\` — Multi-sheet SchemaBlock workspace state (${sheets.length} sheet(s))`,
          `- \`sheets/*.yaml\` — Git-diffable hardware sheet definitions`,
          `- \`local_modules/*.yaml\` — Project-local / custom hardware blocks`,
          `- \`library_snapshot/*.yaml\` — Snapshot of referenced shared library blocks`,
          `- \`build/bom/\` & \`build/linux/\` — Generated BOM CSVs, Device Tree Overlays, and Python tests`,
        ].join('\n'),
      });

      const zipBlob = createZipBlob(zipEntries);
      triggerFileDownload(zipBlob, `${projSlug}_schemablock.zip`, 'application/zip');
      showToast(
        `Exported ${projSlug}_schemablock.zip (${sheets.length} sheet${sheets.length === 1 ? '' : 's'}, ${zipEntries.length} files)`
      );
    } catch (err) {
      showToast(`ZIP export failed: ${err.message}`, 'error');
    }
  };

  const handleImportProjectZip = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const buf = await file.arrayBuffer();
      const files = await parseZipArrayBuffer(buf);

      const projectKey = Object.keys(files).find(
        (k) => k === 'project.json' || k.endsWith('/project.json')
      );

      if (projectKey) {
        const parsed = JSON.parse(files[projectKey]);
        let importedSheets = [];

        if (Array.isArray(parsed.sheets) && parsed.sheets.length > 0) {
          importedSheets = parsed.sheets.map((s, idx) =>
            cloneSheet({
              id: s.id || `sheet_${idx + 1}`,
              name: s.name || s.id || `Sheet ${idx + 1}`,
              nodes: Array.isArray(s.nodes) ? s.nodes : [],
              edges: Array.isArray(s.edges) ? s.edges : [],
            })
          );
        } else if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
          const fallbackId =
            parsed.sheetId || slugifyId(file.name.replace(/\.zip$/i, ''), 'imported_sheet');
          importedSheets = [
            cloneSheet({
              id: fallbackId,
              name: parsed.sheetName || fallbackId,
              nodes: parsed.nodes,
              edges: parsed.edges,
            }),
          ];
        } else {
          throw new Error('project.json is missing valid sheets or nodes/edges arrays.');
        }

        const nextCustom = {};
        if (parsed.customModules && typeof parsed.customModules === 'object') {
          Object.values(parsed.customModules).forEach((m) => {
            const norm = normalizeImportedModule(m, m.id);
            nextCustom[norm.id] = norm;
          });
        }
        Object.entries(files).forEach(([path, content]) => {
          if (/(^|\/)(local_modules|modules)\/[^/]+\.(yaml|yml|json)$/i.test(path)) {
            try {
              const mods = parseModuleFileText(content, path.split('/').pop());
              mods.forEach((m) => {
                if (!MODULE_LIBRARY[m.id] && !nextCustom[m.id]) {
                  nextCustom[m.id] = m;
                }
              });
            } catch {
              // Ignore malformed optional module files
            }
          }
        });

        if (hasUnsavedChanges) {
          recordBackupSnapshot('Before importing ZIP', { force: true, pushToDisk: true });
        }
        pushUndoSnapshot();
        const customCount = Object.keys(nextCustom).length;
        if (customCount > 0) {
          setCustomModules((prev) => ({ ...prev, ...nextCustom }));
        }

        const nextProjName =
          parsed.projectName ||
          file.name.replace(/_schemablock\.zip$/i, '').replace(/\.zip$/i, '');
        const nextActive = importedSheets.some((s) => s.id === parsed.activeSheetId)
          ? parsed.activeSheetId
          : importedSheets[0].id;
        const activeTarget = importedSheets.find((s) => s.id === nextActive) || importedSheets[0];

        setProjectName(nextProjName);
        setDiskProjectSlug(null);
        setIsDemoProject(false);
        setHasUnsavedChanges(true);
        setDeletedSheetIds([]);
        setSheets(importedSheets);
        setActiveSheetId(activeTarget.id);
        setSelectedNodeId(activeTarget.nodes[0]?.id || null);
        setSelectedEdgeId(null);
        setTimeout(() => zoomToExtents(activeTarget.nodes), 60);
        showToast(
          `Loaded "${nextProjName}" into workspace: ${importedSheets.length} sheet(s)${
            customCount > 0 ? ` & ${customCount} local block(s)` : ''
          }`
        );
        return;
      }

      // Fallback: import YAML/JSON block definitions from ZIP
      const importedMods = [];
      Object.entries(files).forEach(([path, content]) => {
        if (/\.(yaml|yml|json)$/i.test(path)) {
          try {
            importedMods.push(...parseModuleFileText(content, path.split('/').pop()));
          } catch {
            // Skip non-module files
          }
        }
      });

      if (importedMods.length > 0) {
        setCustomModules((prev) => {
          const next = { ...prev };
          importedMods.forEach((m) => {
            next[m.id] = m;
          });
          return next;
        });
        setCatalogScope('project');
        showToast(`Imported ${importedMods.length} block(s) from ZIP into Project Local catalog`);
      } else {
        throw new Error('No project.json or SchemaBlock module YAML/JSON files found in ZIP.');
      }
    } catch (err) {
      showToast(`ZIP import failed: ${err.message}`, 'error');
    }
  };

  const handleExportBlock = (mod, format = 'yaml') => {
    if (!mod) return;
    if (format === 'json') {
      triggerFileDownload(
        JSON.stringify(mod, null, 2) + '\n',
        `${mod.id}.json`,
        'application/json;charset=utf-8'
      );
      showToast(`Exported block ${mod.id}.json`);
    } else {
      triggerFileDownload(
        serializeModuleToYaml(mod),
        `${mod.id}.yaml`,
        'text/yaml;charset=utf-8'
      );
      showToast(`Exported block ${mod.id}.yaml`);
    }
  };

  const handleImportBlockFile = async (e) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = '';
    if (fileList.length === 0) return;

    try {
      const imported = [];
      for (const file of fileList) {
        const text = await file.text();
        imported.push(...parseModuleFileText(text, file.name));
      }
      setCustomModules((prev) => {
        const next = { ...prev };
        imported.forEach((m) => {
          next[m.id] = m;
        });
        return next;
      });
      showToast(
        imported.length === 1
          ? `Imported "${imported[0].name}" into local_modules/`
          : `Imported ${imported.length} blocks into local_modules/`
      );
    } catch (err) {
      showToast(`Block import failed: ${err.message}`, 'error');
    }
  };

  // Local Python Disk API Sync Handlers
  const refreshLocalApi = useCallback(
    async (quiet = false) => {
      try {
        const health = await fetchApiJson('/api/health', { method: 'GET' }, 1800);
        const libRes = await fetchApiJson('/api/library', { method: 'GET' }, 2500);
        const loadedLib = libRes.modules || {};
        setDiskLibraryModules(loadedLib);
        setDiskProjects(health.projects || []);
        setDiskDemos(health.demos || []);
        setApiRepoRoot(health.repo_root || '');
        setApiStatus('connected');

        const mergedLib = buildMergedLibrary(loadedLib, customModules);
        setSheets((prev) => prev.map((s) => normalizeSheetEdgesForLibrary(s, mergedLib)));

        if (!quiet) {
          showToast(
            `Connected to Disk API (${Object.keys(loadedLib).length} library blocks, ${
              (health.projects || []).length
            } project(s))`
          );
        }
      } catch {
        setApiStatus('offline');
        if (!quiet) {
          showToast(
            'Disk API offline — run "python3 tools/local_api.py" from your repo root',
            'error'
          );
        }
      }
    },
    [customModules, showToast]
  );

  useEffect(() => {
    refreshLocalApi(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isExistingProjectSlug = useCallback(
    (candidate, ignoreSlug = null) => {
      const slug = slugifyId(candidate, '');
      if (!slug) return false;
      return diskProjects.some((p) => p.slug === slug && p.slug !== ignoreSlug);
    },
    [diskProjects]
  );

  const handleLoadDiskProject = async (slug) => {
    if (!slug) return;
    setIsSyncingDisk(true);
    try {
      const data = await fetchApiJson(`/api/projects/${encodeURIComponent(slug)}`, {
        method: 'GET',
      });
      const nextCustom = data.customModules || {};
      const mergedLib = buildMergedLibrary(diskLibraryModules, nextCustom);
      const loadedSheets = (data.sheets || []).map((s) =>
        normalizeSheetEdgesForLibrary(cloneSheet(s), mergedLib)
      );
      if (loadedSheets.length === 0) {
        throw new Error('Project contains no sheets.');
      }
      if (hasUnsavedChanges) {
        recordBackupSnapshot('Before switching projects', { force: true, pushToDisk: true });
      }
      pushUndoSnapshot();
      setCustomModules(nextCustom);
      setProjectName(data.projectName || slug);
      setDiskProjectSlug(slug);
      setIsDemoProject(false);
      setHasUnsavedChanges(false);
      setDeletedSheetIds([]);
      setSheets(loadedSheets);
      const targetSheet =
        loadedSheets.find((s) => s.id === data.activeSheetId) || loadedSheets[0];
      setActiveSheetId(targetSheet.id);
      setSelectedNodeId(targetSheet.nodes[0]?.id || null);
      setSelectedEdgeId(null);
      setProjectModalOpen(false);
      fetchDiskBackups(slug);
      setTimeout(() => zoomToExtents(targetSheet.nodes), 60);
      showToast(
        `Opened projects/${slug}/ (${loadedSheets.length} sheet${
          loadedSheets.length === 1 ? '' : 's'
        }, via ${data.source})`
      );
    } catch (err) {
      showToast(`Failed to open project: ${err.message}`, 'error');
    } finally {
      setIsSyncingDisk(false);
    }
  };

  const handleOpenDiskDemo = async (slug) => {
    if (!slug) return;
    setIsSyncingDisk(true);
    try {
      const data = await fetchApiJson(`/api/demos/${encodeURIComponent(slug)}`, {
        method: 'GET',
      });
      const nextCustom = data.customModules || {};
      const mergedLib = buildMergedLibrary(diskLibraryModules, nextCustom);
      const loadedSheets = (data.sheets || []).map((s) =>
        normalizeSheetEdgesForLibrary(cloneSheet(s), mergedLib)
      );
      if (loadedSheets.length === 0) throw new Error('Demo contains no sheets.');
      if (hasUnsavedChanges) {
        recordBackupSnapshot('Before opening demo', { force: true, pushToDisk: true });
      }
      pushUndoSnapshot();
      setCustomModules(nextCustom);
      setProjectName(data.projectName || slug);
      setDiskProjectSlug(null);
      setIsDemoProject(true);
      setHasUnsavedChanges(false);
      setDeletedSheetIds([]);
      setSheets(loadedSheets);
      const targetSheet =
        loadedSheets.find((s) => s.id === data.activeSheetId) || loadedSheets[0];
      setActiveSheetId(targetSheet.id);
      setSelectedNodeId(targetSheet.nodes[0]?.id || null);
      setSelectedEdgeId(null);
      setProjectModalOpen(false);
      setTimeout(() => zoomToExtents(targetSheet.nodes), 60);
      showToast(`Opened read-only demo demos/${slug}/`);
    } catch (err) {
      showToast(`Failed to open demo: ${err.message}`, 'error');
    } finally {
      setIsSyncingDisk(false);
    }
  };

  const handleCloneDiskDemo = async (slug) => {
    if (!slug) return;
    setIsSyncingDisk(true);
    try {
      const data = await fetchApiJson(`/api/demos/${encodeURIComponent(slug)}`, {
        method: 'GET',
      });
      const nextCustom = data.customModules || {};
      const mergedLib = buildMergedLibrary(diskLibraryModules, nextCustom);
      const loadedSheets = (data.sheets || []).map((s) =>
        normalizeSheetEdgesForLibrary(cloneSheet(s), mergedLib)
      );
      if (loadedSheets.length === 0) throw new Error('Demo contains no sheets.');
      let suggested = slugifyId(slug, 'my_project');
      let n = 2;
      while (isExistingProjectSlug(suggested)) {
        suggested = `${slugifyId(slug, 'my_project')}_${n}`;
        n += 1;
      }
      setCloneNameInput(suggested);
      setCloneModalState({
        sourceName: data.projectName || `demos/${slug}/`,
        sheets: loadedSheets,
        customModules: nextCustom,
        activeSheetId: data.activeSheetId || loadedSheets[0].id,
      });
    } catch (err) {
      showToast(`Failed to prepare demo clone: ${err.message}`, 'error');
    } finally {
      setIsSyncingDisk(false);
    }
  };

  const handleOpenBuiltinDemo = (presetKey) => {
    const p = PRESETS[presetKey];
    if (!p) return;
    if (hasUnsavedChanges) {
      recordBackupSnapshot('Before opening demo', { force: true, pushToDisk: true });
    }
    const demoSheet = normalizeSheetEdgesForLibrary(
      {
        id: p.sheetId,
        name: p.name.replace(/\s*\([^)]*\)\s*$/, ''),
        nodes: p.nodes.map((n) => ({ ...n })),
        edges: p.edges.map((e) => ({ ...e })),
      },
      moduleLibrary
    );
    pushUndoSnapshot();
    setCustomModules({});
    setProjectName(p.name);
    setDiskProjectSlug(null);
    setIsDemoProject(true);
    setHasUnsavedChanges(false);
    setDeletedSheetIds([]);
    setSheets([demoSheet]);
    setActiveSheetId(demoSheet.id);
    setSelectedNodeId(demoSheet.nodes[0]?.id || null);
    setSelectedEdgeId(null);
    setProjectModalOpen(false);
    setTimeout(() => zoomToExtents(demoSheet.nodes), 60);
    showToast(`Opened read-only demo "${p.name}"`);
  };

  const openCloneCurrentToWorking = () => {
    const base = slugifyId(projectName, 'my_project');
    let suggested = base;
    let n = 2;
    while (isExistingProjectSlug(suggested)) {
      suggested = `${base}_${n}`;
      n += 1;
    }
    setCloneNameInput(suggested);
    setCloneModalState({
      sourceName: projectName,
      sheets: sheets.map(cloneSheet),
      customModules: { ...customModules },
      activeSheetId: sheetId,
    });
  };

  const handleCreateWorkingProject = async (rawName, seedState = null) => {
    const trimmed = String(rawName || '').trim();
    const safeSlug = slugifyId(trimmed, '');
    if (!safeSlug) {
      showToast('Enter a valid project directory name (letters, numbers, underscores).', 'error');
      return;
    }
    if (isExistingProjectSlug(safeSlug)) {
      showToast(`Conflict: projects/${safeSlug}/ already exists. Choose a different name.`, 'error');
      return;
    }

    const nextSheets =
      seedState && Array.isArray(seedState.sheets) && seedState.sheets.length > 0
        ? seedState.sheets.map(cloneSheet)
        : [{ id: 'sheet_1', name: 'Sheet 1', nodes: [], edges: [] }];
    const nextActiveId =
      seedState?.activeSheetId && nextSheets.some((s) => s.id === seedState.activeSheetId)
        ? seedState.activeSheetId
        : nextSheets[0].id;
    const nextCustom = seedState?.customModules ? { ...seedState.customModules } : {};
    const mergedLib = buildMergedLibrary(diskLibraryModules, nextCustom);

    const usedModuleDefs = {};
    const artifactsBySheet = {};
    nextSheets.forEach((s) => {
      artifactsBySheet[s.id] = generateArtifacts(s.id, s.nodes, s.edges, mergedLib);
      s.nodes.forEach((n) => {
        if (!diskLibraryModules[n.moduleId] && mergedLib[n.moduleId]) {
          usedModuleDefs[n.moduleId] = mergedLib[n.moduleId];
        }
      });
    });

    if (apiStatus === 'connected') {
      setIsSyncingDisk(true);
      try {
        const res = await fetchApiJson(
          '/api/projects/create',
          {
            method: 'POST',
            body: JSON.stringify({
              slug: safeSlug,
              projectName: trimmed || safeSlug,
              activeSheetId: nextActiveId,
              sheets: nextSheets,
              customModules: nextCustom,
              usedModuleDefs,
              artifactsBySheet,
            }),
          },
          5000
        );
        pushUndoSnapshot();
        setCustomModules(nextCustom);
        setProjectName(trimmed || safeSlug);
        setDiskProjectSlug(res.slug || safeSlug);
        setIsDemoProject(false);
        setHasUnsavedChanges(false);
        setDeletedSheetIds([]);
        setSheets(nextSheets);
        setActiveSheetId(nextActiveId);
        const activeTarget = nextSheets.find((s) => s.id === nextActiveId) || nextSheets[0];
        setSelectedNodeId(activeTarget.nodes[0]?.id || null);
        setSelectedEdgeId(null);
        setNewProjNameInput('');
        setCloneModalState(null);
        setProjectModalOpen(false);
        await refreshLocalApi(true);
        setTimeout(() => zoomToExtents(activeTarget.nodes), 60);
        showToast(`Created projects/${res.slug || safeSlug}/ on disk`);
      } catch (err) {
        showToast(`Create project failed: ${err.message}`, 'error');
      } finally {
        setIsSyncingDisk(false);
      }
      return;
    }

    // Browser Mode fallback when local_api.py is offline
    pushUndoSnapshot();
    setCustomModules(nextCustom);
    setProjectName(trimmed || safeSlug);
    setDiskProjectSlug(null);
    setIsDemoProject(false);
    setHasUnsavedChanges(true);
    setDeletedSheetIds([]);
    setSheets(nextSheets);
    setActiveSheetId(nextActiveId);
    const activeTarget = nextSheets.find((s) => s.id === nextActiveId) || nextSheets[0];
    setSelectedNodeId(activeTarget.nodes[0]?.id || null);
    setSelectedEdgeId(null);
    setNewProjNameInput('');
    setCloneModalState(null);
    setProjectModalOpen(false);
    setTimeout(() => zoomToExtents(activeTarget.nodes), 60);
    showToast(`Created "${trimmed || safeSlug}" in Browser Mode (start local_api.py to save to disk)`);
  };

  const handleRenameProjectDirectory = async (rawName) => {
    setEditingProjectName(false);
    const trimmed = String(rawName || '').trim();
    if (!trimmed) return;
    const nextSlug = slugifyId(trimmed, '');
    if (!nextSlug) {
      showToast('Project directory name must contain letters or numbers.', 'error');
      return;
    }
    if (nextSlug === diskProjectSlug && trimmed === projectName) return;

    if (isExistingProjectSlug(nextSlug, diskProjectSlug)) {
      showToast(
        `Cannot rename: projects/${nextSlug}/ already exists on disk. Choose a different name.`,
        'error'
      );
      return;
    }

    if (apiStatus === 'connected' && diskProjectSlug) {
      setIsSyncingDisk(true);
      try {
        const res = await fetchApiJson(
          `/api/projects/${encodeURIComponent(diskProjectSlug)}/rename`,
          {
            method: 'POST',
            body: JSON.stringify({ newSlug: nextSlug, newName: trimmed }),
          },
          4000
        );
        setDiskProjectSlug(res.slug);
        setProjectName(res.projectName || trimmed);
        await refreshLocalApi(true);
        showToast(`Renamed directory to projects/${res.slug}/ on disk`);
      } catch (err) {
        showToast(`Rename failed: ${err.message}`, 'error');
      } finally {
        setIsSyncingDisk(false);
      }
      return;
    }

    setProjectName(trimmed);
    setHasUnsavedChanges(true);
    showToast(`Directory set to projects/${nextSlug}/ — click Save to Disk to write`);
  };

  const handleSaveProjectToDisk = async () => {
    if (isDemoProject) {
      showToast('Read-only demo cannot be overwritten — click Clone to Working Project.', 'error');
      return;
    }
    const targetSlug = diskProjectSlug || slugifyId(projectName, 'schemablock_project');
    if (!diskProjectSlug && isExistingProjectSlug(targetSlug)) {
      showToast(
        `Conflict: projects/${targetSlug}/ already exists! Rename this project before saving.`,
        'error'
      );
      return;
    }

    const usedModuleDefs = {};
    const artifactsBySheet = {};
    sheets.forEach((s) => {
      artifactsBySheet[s.id] = generateArtifacts(s.id, s.nodes, s.edges, moduleLibrary);
      s.nodes.forEach((n) => {
        if (!diskLibraryModules[n.moduleId] && moduleLibrary[n.moduleId]) {
          usedModuleDefs[n.moduleId] = moduleLibrary[n.moduleId];
        }
      });
    });

    setIsSyncingDisk(true);
    try {
      const res = await fetchApiJson(
        `/api/projects/${encodeURIComponent(targetSlug)}/save`,
        {
          method: 'POST',
          body: JSON.stringify({
            projectName,
            activeSheetId: sheetId,
            sheets,
            customModules,
            usedModuleDefs,
            artifactsBySheet,
            deletedSheetIds,
            createOnly: !diskProjectSlug,
          }),
        },
        6000
      );
      setDiskProjectSlug(res.slug || targetSlug);
      setHasUnsavedChanges(false);
      setDeletedSheetIds([]);
      await refreshLocalApi(true);
      await fetchDiskBackups(res.slug || targetSlug);

      const valList = Array.isArray(res.validation) ? res.validation : [];
      const errCount = valList.reduce((acc, v) => acc + (v.errors?.length || 0), 0);
      const warnCount = valList.reduce((acc, v) => acc + (v.warnings?.length || 0), 0);
      if (errCount > 0) {
        showToast(
          `Saved projects/${res.slug}/ (${res.written_files?.length || 0} files) — Python validator found ${errCount} error(s)`,
          'error'
        );
      } else if (warnCount > 0) {
        showToast(
          `Saved projects/${res.slug}/ (${res.written_files?.length || 0} files) — passed with ${warnCount} warning(s)`
        );
      } else {
        showToast(
          `Saved projects/${res.slug}/ (${res.written_files?.length || 0} files) — strict validator PASS`
        );
      }
    } catch (err) {
      showToast(`Save to disk failed: ${err.message}`, 'error');
    } finally {
      setIsSyncingDisk(false);
    }
  };

  const handleSaveBlockToDisk = async (mod, scope = 'library') => {
    if (!mod) return;
    setIsSyncingDisk(true);
    try {
      const slug = slugifyId(projectName, 'schemablock_project');
      const res = await fetchApiJson(
        '/api/modules/save',
        {
          method: 'POST',
          body: JSON.stringify({ module: mod, scope, projectSlug: slug }),
        },
        4000
      );
      await refreshLocalApi(true);
      const validOk = res.validation?.valid !== false;
      showToast(
        `Saved ${res.path} (${validOk ? 'validator PASS' : 'validator warnings/errors'})`,
        validOk ? 'success' : 'error'
      );
    } catch (err) {
      showToast(`Failed to save block to disk: ${err.message}`, 'error');
    } finally {
      setIsSyncingDisk(false);
    }
  };

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return Object.values(moduleLibrary).filter((m) => {
      if (catalogScope === 'library' && m.isCustom) return false;
      if (catalogScope === 'project' && !m.isCustom) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        (m.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, catalogScope, moduleLibrary]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const selectedMod = selectedNode ? moduleLibrary[selectedNode.moduleId] : null;
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId) || null;

  const usedI2cAddrs = useMemo(() => {
    const map = new Map();
    nodes.forEach((n) => {
      const mod = moduleLibrary[n.moduleId];
      if (!mod?.hasI2cAddress) return;
      const a = (n.i2cAddr || mod.defaultI2cAddr || '').toLowerCase();
      if (!a) return;
      if (!map.has(a)) map.set(a, []);
      map.get(a).push(n.id);
    });
    return map;
  }, [nodes, moduleLibrary]);

  const artifacts = useMemo(
    () => generateArtifacts(sheetId, nodes, edges, moduleLibrary),
    [sheetId, nodes, edges, moduleLibrary]
  );

  const allSectionsCollapsed = Object.values(collapsedSections).every(Boolean);
  const toggleAllSections = () => {
    const nextVal = !allSectionsCollapsed;
    setCollapsedSections({
      overview: nextVal,
      addressing: nextVal,
      pins: nextVal,
      docs: nextVal,
    });
  };
  const toggleSection = (key) =>
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const signalsOnly = !visibleLayers.power && !visibleLayers.ground && visibleLayers.signal;
  const toggleSignalsOnly = () => {
    if (signalsOnly) {
      setVisibleLayers({ power: true, ground: true, signal: true });
    } else {
      setVisibleLayers({ power: false, ground: false, signal: true });
    }
  };

  const bothPanelsCollapsed = leftCollapsed && rightCollapsed;
  const toggleBothPanels = () => {
    const next = !bothPanelsCollapsed;
    setLeftCollapsed(next);
    setRightCollapsed(next);
  };

  const handleWheelZoom = (e) => {
    if (!canvasRef.current) return;
    e.preventDefault();
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    setViewport((v) => {
      const nextZ = Math.max(0.3, Math.min(2.0, v.zoom * factor));
      const ratio = nextZ / v.zoom;
      return {
        zoom: nextZ,
        x: mx - (mx - v.x) * ratio,
        y: my - (my - v.y) * ratio,
      };
    });
  };

  const copyArtifactText = (key, text) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  return (
    <div className="h-screen w-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden select-none font-sans">
      {/* Hidden File Inputs (inline display:none fallback guarantees never shown) */}
      <input
        ref={zipInputRef}
        type="file"
        accept=".zip,application/zip"
        className="hidden"
        style={{ display: 'none' }}
        onChange={handleImportProjectZip}
      />
      <input
        ref={blockInputRef}
        type="file"
        multiple
        accept=".yaml,.yml,.json"
        className="hidden"
        style={{ display: 'none' }}
        onChange={handleImportBlockFile}
      />

      {/* ====================================================================
          TOP TOOLBAR
      ==================================================================== */}
      <header className="px-3.5 py-2 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0 z-20">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 mr-1">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
              <Cpu className="w-4 h-4" />
            </div>
            <span className="font-bold text-sm tracking-tight text-white">SchemaBlock</span>
            <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-mono text-slate-400">
              v0.6
            </span>
          </div>

          {/* Undo / Redo */}
          <div className="flex items-center rounded-md border border-slate-700 overflow-hidden bg-slate-950">
            <button
              onClick={handleUndo}
              disabled={history.past.length === 0}
              className="px-2 py-1 text-xs flex items-center gap-1 hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed text-slate-200 border-r border-slate-800"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Undo
            </button>
            <button
              onClick={handleRedo}
              disabled={history.future.length === 0}
              className="px-1.5 py-1 text-xs flex items-center hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed text-slate-200"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Prominent Projects & Demos Manager Button */}
          <button
            onClick={() => {
              setProjectModalTab(apiStatus === 'connected' ? 'working' : 'demos');
              setProjectModalOpen(true);
            }}
            className="px-2.5 py-1 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-xs font-semibold text-sky-100 flex items-center gap-1.5 transition"
            title="Open working projects from projects/, create a new project, or browse read-only demos"
          >
            <FolderOpen className="w-3.5 h-3.5 text-sky-300" />
            Open / Projects
          </button>

          {/* Auto-Backups & Recovery Button */}
          <button
            onClick={() => {
              if (apiStatus === 'connected' && !isDemoProject && diskProjectSlug) {
                fetchDiskBackups(diskProjectSlug);
              }
              setBackupsModalOpen(true);
            }}
            className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition"
            title={
              lastAutoBackupAt
                ? `View & restore auto-saved backups (last backup ${formatBackupTimestamp(
                    lastAutoBackupAt
                  )})`
                : 'View & restore auto-saved recovery backups'
            }
          >
            <History className="w-3.5 h-3.5 text-amber-300" />
            Backups
            {browserBackups.length + diskBackups.length > 0 && (
              <span className="px-1 rounded bg-slate-900 border border-slate-700 text-[10px] font-mono text-amber-200">
                {browserBackups.length + diskBackups.length}
              </span>
            )}
          </button>

          {/* Project ZIP Export / Import */}
          <div className="flex items-center gap-1">
            <button
              onClick={handleExportProjectZip}
              className="px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-medium text-emerald-200 flex items-center gap-1.5 transition"
              title="Download full multi-sheet project as a .zip archive"
            >
              <Download className="w-3.5 h-3.5" />
              Export ZIP
            </button>
            <button
              onClick={() => zipInputRef.current?.click()}
              className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition"
              title="Load a SchemaBlock .zip project into the workspace"
            >
              <Upload className="w-3.5 h-3.5" />
              Import ZIP
            </button>
          </div>

          {/* Wire Layer Visibility Toggles */}
          <div className="flex items-center rounded-md border border-slate-700 bg-slate-950 overflow-hidden text-xs">
            <button
              onClick={() => setVisibleLayers((l) => ({ ...l, power: !l.power }))}
              className={`px-2 py-1 flex items-center gap-1 border-r border-slate-800 transition ${
                visibleLayers.power
                  ? 'bg-amber-500/20 text-amber-200'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
              title="Toggle Power wires"
            >
              {visibleLayers.power ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              Power
            </button>
            <button
              onClick={() => setVisibleLayers((l) => ({ ...l, ground: !l.ground }))}
              className={`px-2 py-1 flex items-center gap-1 border-r border-slate-800 transition ${
                visibleLayers.ground
                  ? 'bg-slate-700/70 text-slate-100'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
              title="Toggle Ground wires"
            >
              {visibleLayers.ground ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              GND
            </button>
            <button
              onClick={() => setVisibleLayers((l) => ({ ...l, signal: !l.signal }))}
              className={`px-2 py-1 flex items-center gap-1 border-r border-slate-800 transition ${
                visibleLayers.signal
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
              title="Toggle Signal wires"
            >
              {visibleLayers.signal ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              Signals
            </button>
            <button
              onClick={toggleSignalsOnly}
              className={`px-2 py-1 text-[11px] transition ${
                signalsOnly ? 'bg-sky-500/30 text-sky-100 font-medium' : 'text-slate-400 hover:text-white'
              }`}
              title="Quick toggle between Signals Only and All Wires"
            >
              {signalsOnly ? 'Show All' : 'Signals Only'}
            </button>
          </div>
        </div>

        {/* Right Toolbar Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Live ERC Status Pill */}
          <button
            onClick={() => {
              setRightCollapsed(false);
              setInspectorTab('erc');
            }}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold border flex items-center gap-1.5 transition ${
              erc.errors.length > 0
                ? 'bg-rose-500/20 text-rose-200 border-rose-500/50'
                : erc.intentionalJoints.length > 0
                ? 'bg-amber-500/20 text-amber-200 border-amber-500/50'
                : 'bg-emerald-500/15 text-emerald-200 border-emerald-500/40'
            }`}
          >
            {erc.errors.length > 0 ? (
              <>
                <ShieldAlert className="w-3.5 h-3.5" />
                {erc.errors.length} ERC Error{erc.errors.length === 1 ? '' : 's'}
              </>
            ) : erc.intentionalJoints.length > 0 ? (
              <>
                <AlertTriangle className="w-3.5 h-3.5" />
                {erc.intentionalJoints.length} EMC Advisory
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                ERC Passed
              </>
            )}
          </button>

          {/* Smart Route Toggle */}
          <button
            onClick={() => setRoutingMode((m) => (m === 'around' ? 'direct' : 'around'))}
            className={`px-2.5 py-1 rounded-md text-xs font-medium border flex items-center gap-1.5 transition ${
              routingMode === 'around'
                ? 'bg-sky-500/15 text-sky-200 border-sky-400/40'
                : 'bg-slate-800 text-slate-300 border-slate-700'
            }`}
            title="Switch between obstacle-avoiding 90° schematic routing and direct elbow routing"
          >
            <GitBranch className="w-3.5 h-3.5" />
            {routingMode === 'around' ? 'Smart Route' : 'Direct Elbow'}
          </button>

          {/* Shrink Panels */}
          <button
            onClick={toggleBothPanels}
            className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5"
            title="Collapse or expand both sidebars for maximum wiring space"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            {bothPanelsCollapsed ? 'Expand Panels' : 'Shrink Panels'}
          </button>

          {/* Zoom Controls */}
          <div className="flex items-center rounded-md border border-slate-700 bg-slate-950 overflow-hidden text-xs">
            <button
              onClick={() => setViewport((v) => ({ ...v, zoom: Math.max(0.3, v.zoom * 0.85) }))}
              className="px-1.5 py-1 hover:bg-slate-800 text-slate-300"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 font-mono text-[11px] text-slate-300">
              {Math.round(viewport.zoom * 100)}%
            </span>
            <button
              onClick={() => setViewport((v) => ({ ...v, zoom: Math.min(2.0, v.zoom * 1.15) }))}
              className="px-1.5 py-1 hover:bg-slate-800 text-slate-300 border-r border-slate-800"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => zoomToExtents()}
              className="px-2 py-1 hover:bg-slate-800 text-emerald-300 flex items-center gap-1 font-medium"
              title="Zoom to Extents (F)"
            >
              <Maximize2 className="w-3 h-3" />
              Fit
            </button>
          </div>

          {/* Outputs Drawer Button */}
          <button
            onClick={() => setDrawerOpen((o) => !o)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium border flex items-center gap-1.5 transition ${
              drawerOpen
                ? 'bg-sky-500/20 text-sky-200 border-sky-400/50'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            Outputs
          </button>
        </div>
      </header>

      {/* ====================================================================
          WORKING PROJECT & MULTI-SHEET TAB BAR
      ==================================================================== */}
      <div className="px-3.5 py-1.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0 z-10 overflow-x-auto">
        <div className="flex items-center gap-2 shrink-0">
          {isDemoProject ? (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="px-2 py-0.5 rounded bg-purple-500/20 border border-purple-400/45 text-purple-200 font-mono text-[11px] flex items-center gap-1">
                <Lock className="w-3 h-3" />
                demos/{slugifyId(projectName, 'demo')}/ (Read-Only)
              </span>
              <button
                onClick={openCloneCurrentToWorking}
                className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-[11px] font-semibold text-emerald-200 flex items-center gap-1 transition"
                title="Copy this read-only demo into a new writable directory under projects/"
              >
                <FolderPlus className="w-3 h-3" />
                Clone to Working Project
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <FolderOpen className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="font-mono text-[11px] text-slate-500">projects/</span>
              {editingProjectName ? (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    autoFocus
                    value={projectNameDraft}
                    onChange={(e) => setProjectNameDraft(e.target.value)}
                    onBlur={() => handleRenameProjectDirectory(projectNameDraft)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                      if (e.key === 'Escape') setEditingProjectName(false);
                    }}
                    className={`bg-slate-900 border rounded px-1.5 py-0.5 text-xs font-mono text-white w-44 focus:outline-none ${
                      isExistingProjectSlug(projectNameDraft, diskProjectSlug)
                        ? 'border-rose-500 text-rose-200'
                        : 'border-emerald-400'
                    }`}
                  />
                  {isExistingProjectSlug(projectNameDraft, diskProjectSlug) && (
                    <span className="text-[10px] font-semibold text-rose-400">
                      Exists!
                    </span>
                  )}
                </div>
              ) : (
                <button
                  onClick={() => {
                    setProjectNameDraft(diskProjectSlug || projectName);
                    setEditingProjectName(true);
                  }}
                  className="font-mono text-xs font-semibold text-slate-100 hover:text-emerald-300 flex items-center gap-1"
                  title={
                    diskProjectSlug && apiStatus === 'connected'
                      ? `Click to rename directory projects/${diskProjectSlug}/ on disk`
                      : 'Click to change working project directory name'
                  }
                >
                  {diskProjectSlug || slugifyId(projectName, 'project')}
                  <Pencil className="w-2.5 h-2.5 text-slate-500" />
                </button>
              )}
              <span className="font-mono text-[11px] text-slate-500">/sheets/</span>
              {!diskProjectSlug && apiStatus === 'connected' && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-mono text-amber-300">
                  unsaved
                </span>
              )}
            </div>
          )}

          <div className="h-4 w-px bg-slate-800" />

          {/* Sheet Tabs */}
          <div className="flex items-center gap-1.5">
            {sheets.map((s) => {
              const isActive = s.id === sheetId;
              const st = sheetStatuses[s.id] || 'ok';
              const dotCls =
                st === 'error'
                  ? 'bg-rose-500'
                  : st === 'warn'
                  ? 'bg-amber-400'
                  : 'bg-emerald-400';

              return (
                <div
                  key={s.id}
                  onClick={() => !isActive && switchSheet(s.id)}
                  onDoubleClick={() => {
                    setRenamingSheetId(s.id);
                    setRenameDraft(s.name);
                  }}
                  className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border transition cursor-pointer ${
                    isActive
                      ? 'bg-slate-800/95 border-sky-400/60 text-white shadow-sm'
                      : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                  title={`${s.name} (${s.id}.yaml · ${s.nodes.length} blocks) — double-click to rename`}
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${dotCls}`} />
                  {renamingSheetId === s.id ? (
                    <input
                      type="text"
                      autoFocus
                      value={renameDraft}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={() => commitRenameSheet(s.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                        if (e.key === 'Escape') setRenamingSheetId(null);
                      }}
                      className="bg-slate-950 border border-sky-400 rounded px-1 py-0 text-xs text-white w-28 focus:outline-none"
                    />
                  ) : (
                    <span className="max-w-[150px] truncate font-medium">{s.name}</span>
                  )}
                  <span className="text-[10px] font-mono text-slate-500">({s.nodes.length})</span>
                  {isActive && renamingSheetId !== s.id && (
                    <>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setRenamingSheetId(s.id);
                          setRenameDraft(s.name);
                        }}
                        className="p-0.5 rounded hover:bg-slate-700 text-slate-400 hover:text-white"
                        title="Rename sheet"
                      >
                        <Pencil className="w-2.5 h-2.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          duplicateSheet(s.id);
                        }}
                        className="p-0.5 rounded hover:bg-slate-700 text-slate-400 hover:text-white"
                        title="Duplicate sheet"
                      >
                        <Copy className="w-2.5 h-2.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          requestDeleteSheet(s.id);
                        }}
                        className="p-0.5 rounded hover:bg-rose-500/25 text-slate-400 hover:text-rose-300"
                        title={
                          sheets.length > 1
                            ? `Delete sheet "${s.name}" (asks for confirmation)`
                            : `Clear sheet "${s.name}" (asks for confirmation)`
                        }
                        aria-label={
                          sheets.length > 1 ? `Delete sheet ${s.name}` : `Clear sheet ${s.name}`
                        }
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              );
            })}

            <button
              onClick={createBlankSheet}
              className="px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs text-emerald-200 font-medium flex items-center gap-1 shrink-0 transition"
              title="Add a new blank schematic sheet to this project"
            >
              <FilePlus className="w-3.5 h-3.5" />
              New Sheet
            </button>
          </div>
        </div>

        {/* Local Python Disk API Sync Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {apiStatus === 'connected' ? (
            <>
              <span
                className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-mono text-emerald-300 flex items-center gap-1"
                title={`Connected to ${LOCAL_API_BASE} (${apiRepoRoot})`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Disk API
              </span>
              {!isDemoProject && (
                <button
                  onClick={handleSaveProjectToDisk}
                  disabled={isSyncingDisk}
                  className={`px-2.5 py-0.5 rounded text-[11px] font-semibold flex items-center gap-1 disabled:opacity-50 transition border ${
                    hasUnsavedChanges || !diskProjectSlug
                      ? 'bg-emerald-500/25 hover:bg-emerald-500/35 border-emerald-400/70 text-emerald-100'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                  }`}
                  title={`Write project.json, sheets/*.yaml, local_modules/, and build/ to projects/${
                    diskProjectSlug || slugifyId(projectName, 'project')
                  }/`}
                >
                  <Save className="w-3 h-3" />
                  {isSyncingDisk
                    ? 'Saving…'
                    : hasUnsavedChanges || !diskProjectSlug
                    ? 'Save to Disk*'
                    : 'Saved'}
                </button>
              )}
              <button
                onClick={() => refreshLocalApi(false)}
                disabled={isSyncingDisk}
                className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300"
                title="Reload library/modules/, demos/, and projects/ list from disk"
              >
                <RefreshCw className={`w-3 h-3 ${isSyncingDisk ? 'animate-spin' : ''}`} />
              </button>
            </>
          ) : (
            <button
              onClick={() => refreshLocalApi(false)}
              className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] font-mono text-slate-400 hover:text-slate-200 flex items-center gap-1.5 transition"
              title='Run "python3 tools/local_api.py" from your repo root to enable live disk sync'
            >
              <HardDrive className="w-3 h-3 text-slate-500" />
              {apiStatus === 'checking'
                ? 'Checking Disk API…'
                : 'Browser Mode · Connect Disk API'}
            </button>
          )}
        </div>
      </div>

      {/* ====================================================================
          MAIN WORKSPACE (LEFT CATALOG | CANVAS | RIGHT INSPECTOR)
      ==================================================================== */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* LEFT SIDEBAR: BLOCK LIBRARY */}
        {leftCollapsed ? (
          <aside className="w-10 bg-slate-900/90 border-r border-slate-800 flex flex-col items-center py-3 gap-3 shrink-0 z-10">
            <button
              onClick={() => setLeftCollapsed(false)}
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
              title="Expand Block Library"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <div
              className="text-[10px] font-semibold uppercase tracking-widest text-slate-400"
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              Block Library ({filteredCatalog.length})
            </div>
          </aside>
        ) : (
          <aside
            style={{ width: `${leftWidth}px` }}
            className="bg-slate-900/90 border-r border-slate-800 flex flex-col shrink-0 z-10 relative"
          >
            <div className="p-3 border-b border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">
                  Block Library ({filteredCatalog.length})
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => blockInputRef.current?.click()}
                    className="px-1.5 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/30 border border-sky-400/40 text-[10px] font-medium text-sky-200 flex items-center gap-1"
                    title="Import hardware block (.yaml, .yml, or .json) into project local_modules/"
                  >
                    <Upload className="w-3 h-3" />
                    Import
                  </button>
                  <button
                    onClick={() => setLeftCollapsed(true)}
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300"
                    title="Shrink Block Library sidebar"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search I2C, isolated, mux..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-md pl-8 pr-2.5 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div className="grid grid-cols-3 gap-1 bg-slate-950 p-0.5 rounded-md border border-slate-800 text-[10px]">
                {[
                  { id: 'all', label: `All (${Object.keys(moduleLibrary).length})` },
                  {
                    id: 'library',
                    label: `Library (${
                      Object.values(moduleLibrary).filter((m) => !m.isCustom).length
                    })`,
                  },
                  { id: 'project', label: `Local (${Object.keys(customModules).length})` },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setCatalogScope(opt.id)}
                    className={`py-1 rounded font-medium transition ${
                      catalogScope === opt.id
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {filteredCatalog.length === 0 ? (
                <div className="p-3 rounded-lg bg-slate-950/70 border border-dashed border-slate-800 text-[11px] text-slate-400 text-center">
                  {catalogScope === 'project'
                    ? 'No project-local blocks yet. Click Import above to add custom YAML/JSON blocks.'
                    : 'No matching blocks found.'}
                </div>
              ) : (
                filteredCatalog.map((mod) => (
                  <div
                    key={mod.id}
                    className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 hover:border-slate-600 transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100 leading-snug truncate">
                          {mod.name}
                        </div>
                        <div className="mt-1 flex items-center gap-1 flex-wrap text-[10px]">
                          <span className="text-slate-400">{mod.category}</span>
                          {mod.isCustom ? (
                            <span className="px-1.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-mono">
                              local_modules/
                            </span>
                          ) : mod.inRepoYaml ? (
                            <span className="px-1.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono">
                              library/
                            </span>
                          ) : (
                            <span className="px-1.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono">
                              library (demo)
                            </span>
                          )}
                          {mod.isolatedBarrier && (
                            <span className="px-1.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-mono">
                              {mod.isolationRating || '2.5kV'} ISO
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleExportBlock(mod, 'yaml')}
                          className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
                          title={`Export ${mod.id}.yaml`}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => addModuleToCanvas(mod.id)}
                          className="p-1 rounded bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30"
                          title={`Add ${mod.name} to sheet`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Resize handle */}
            <div
              onMouseDown={(e) =>
                setDragState({ type: 'resize-left', startX: e.clientX, origW: leftWidth })
              }
              className="w-1.5 hover:bg-sky-400/50 cursor-col-resize absolute top-0 right-0 bottom-0 transition"
              title="Drag to resize Block Library"
            />
          </aside>
        )}

        {/* CENTER CANVAS */}
        <main
          ref={canvasRef}
          onWheel={handleWheelZoom}
          onMouseDown={(e) => {
            if (e.button !== 0) return;
            setSelectedEdgeId(null);
            setDragState({
              type: 'pan',
              startX: e.clientX,
              startY: e.clientY,
              origX: viewport.x,
              origY: viewport.y,
            });
          }}
          className="flex-1 relative overflow-hidden bg-slate-950 cursor-grab active:cursor-grabbing"
          style={{
            backgroundImage: 'radial-gradient(#1e293b 1.25px, transparent 1.25px)',
            backgroundSize: `${24 * viewport.zoom}px ${24 * viewport.zoom}px`,
            backgroundPosition: `${viewport.x}px ${viewport.y}px`,
          }}
        >
          {/* Floating Help Hint */}
          <div className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-md bg-slate-900/85 border border-slate-800 text-[11px] text-slate-400 pointer-events-none">
            Drag dots to wire · Click wire for EMC Joint / Delete · F Fit · Ctrl+Z Undo
          </div>

          {/* Toast Banner */}
          {toast && (
            <div
              className={`absolute top-3 right-3 z-30 px-3 py-2 rounded-lg border text-xs font-medium shadow-lg flex items-center gap-2 ${
                toast.tone === 'error'
                  ? 'bg-rose-950/95 border-rose-500/60 text-rose-200'
                  : 'bg-emerald-950/95 border-emerald-500/60 text-emerald-200'
              }`}
            >
              <span>{toast.message}</span>
              <button onClick={() => setToast(null)} className="opacity-70 hover:opacity-100">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Empty Sheet Helper */}
          {nodes.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="px-5 py-4 rounded-xl bg-slate-900/80 border border-dashed border-slate-700 text-center max-w-sm">
                <div className="text-sm font-semibold text-slate-200">Blank Sheet: {activeSheet.name}</div>
                <div className="mt-1 text-xs text-slate-400">
                  Click <span className="text-emerald-300 font-semibold">+</span> beside any hardware block in the left catalog to start wiring.
                </div>
              </div>
            </div>
          )}

          {/* Shared World Coordinate Space */}
          <div
            ref={worldRef}
            className="absolute top-0 left-0 origin-top-left"
            style={{
              transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
            }}
          >
            {/* SVG Wire Layer */}
            <svg
              className="absolute top-0 left-0 overflow-visible pointer-events-none"
              width="1"
              height="1"
              style={{ zIndex: 1 }}
            >
              {visibleEdges.map((edge) => {
                const route = edgeRoutes[edge.id];
                if (!route?.d) return null;
                const fromNode = nodes.find((n) => n.id === edge.fromNode);
                const portMeta = fromNode ? getPortMeta(fromNode, edge.fromPort, moduleLibrary) : null;
                const baseColor = BUS_STYLES[portMeta?.bus || 'I2C']?.color || '#38bdf8';
                const isBreach = erc.breachEdgeIds.has(edge.id);
                const isJoint = erc.jointEdgeIds.has(edge.id);
                const isSelected = edge.id === selectedEdgeId;

                const strokeColor = isBreach ? '#f43f5e' : isJoint ? '#fbbf24' : baseColor;

                return (
                  <g key={edge.id}>
                    {/* Dark halo under wire for clean 90° crossing gaps */}
                    <path
                      d={route.d}
                      fill="none"
                      stroke="#020617"
                      strokeWidth={isSelected ? 7.5 : 6}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* Visible schematic trace */}
                    <path
                      d={route.d}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={isSelected ? 3.5 : isBreach ? 3 : 2.25}
                      strokeDasharray={isJoint ? '6 4' : undefined}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* Wide invisible hit target for easy wire selection */}
                    <path
                      d={route.d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      className="pointer-events-auto cursor-pointer"
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedEdgeId(edge.id);
                        setRightCollapsed(false);
                      }}
                    />
                    {/* EMC Joint badge at midpoint */}
                    {isJoint && route.midPoint && (
                      <g transform={`translate(${route.midPoint.x}, ${route.midPoint.y})`}>
                        <rect
                          x="-24"
                          y="-9"
                          width="48"
                          height="18"
                          rx="4"
                          fill="#451a03"
                          stroke="#f59e0b"
                          strokeWidth="1.2"
                        />
                        <text
                          textAnchor="middle"
                          dy="3.5"
                          fill="#fde68a"
                          fontSize="9"
                          fontFamily="monospace"
                          fontWeight="600"
                        >
                          JOINT
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Same-net Solder Junction Dots */}
              {junctionDots.map((dot, idx) => (
                <circle
                  key={`j_${idx}`}
                  cx={dot.x}
                  cy={dot.y}
                  r={4.2}
                  fill={dot.color}
                  stroke="#020617"
                  strokeWidth={1.5}
                />
              ))}

              {/* Live Draft Wire */}
              {draftWire && (
                <path
                  d={`M ${draftWire.startX} ${draftWire.startY} L ${draftWire.currX} ${draftWire.currY}`}
                  fill="none"
                  stroke={BUS_STYLES[draftWire.bus]?.color || '#38bdf8'}
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                />
              )}
            </svg>

            {/* Hardware Block Nodes */}
            {nodes.map((node) => {
              const mod = moduleLibrary[node.moduleId];
              if (!mod) return null;
              const effPorts = getEffectivePorts(node, mod);
              const leftPorts = effPorts.filter((p) => p.side === 'left');
              const rightPorts = effPorts.filter((p) => p.side === 'right');

              const st = erc.nodeStatus[node.id] || { errors: [], warnings: [] };
              const hasErr = st.errors.length > 0;
              const hasWarn = !hasErr && st.warnings.length > 0;
              const isSelected = node.id === selectedNodeId;

              const borderCls = isSelected
                ? 'border-sky-400 shadow-[0_0_0_2px_rgba(56,189,248,0.28)]'
                : hasErr
                ? 'border-rose-500/80 shadow-[0_0_16px_rgba(244,63,94,0.2)]'
                : hasWarn
                ? 'border-amber-400/75'
                : 'border-emerald-500/60';

              const variantLabel = mod.variants?.find((v) => v.id === node.variant)?.label;

              return (
                <div
                  key={node.id}
                  ref={(el) => {
                    if (el) nodeRefs.current.set(node.id, el);
                    else nodeRefs.current.delete(node.id);
                  }}
                  style={{
                    left: `${node.x}px`,
                    top: `${node.y}px`,
                    width: mod.isolatedBarrier ? '284px' : '252px',
                    zIndex: isSelected ? 10 : 5,
                  }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setSelectedNodeId(node.id);
                    setSelectedEdgeId(null);
                  }}
                  className={`absolute rounded-xl bg-slate-900/95 border-2 transition-colors ${borderCls}`}
                >
                  {/* Node Header (Drag Handle) */}
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setSelectedNodeId(node.id);
                      setSelectedEdgeId(null);
                      dragMovedRef.current = false;
                      setDragState({
                        type: 'node',
                        nodeId: node.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: node.x,
                        origY: node.y,
                        preDragSnap: cloneWorkspaceSnapshot(projectName, sheetId, sheets),
                      });
                    }}
                    className="px-3 py-2 border-b border-slate-800 bg-slate-950/85 rounded-t-[10px] cursor-move"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-bold text-slate-100 leading-snug truncate">
                        {mod.name}
                      </div>
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 mt-0.5 ${
                          hasErr ? 'bg-rose-500' : hasWarn ? 'bg-amber-400' : 'bg-emerald-400'
                        }`}
                        title={hasErr ? st.errors[0] : hasWarn ? st.warnings[0] : 'All buses valid'}
                      />
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap text-[10px] font-mono">
                      <span className="text-slate-400">{node.id}</span>
                      {variantLabel && (
                        <span className="px-1.5 py-0.2 rounded bg-sky-500/20 text-sky-200 border border-sky-400/30">
                          {variantLabel}
                        </span>
                      )}
                      {mod.hasI2cAddress && (
                        <span className="px-1.5 py-0.2 rounded bg-slate-800 text-sky-300 border border-slate-700">
                          I2C {node.i2cAddr || mod.defaultI2cAddr}
                        </span>
                      )}
                      {node.groundDomain && (
                        <span
                          className={`px-1.5 py-0.2 rounded border ${
                            node.groundDomain === 'GND_ISO'
                              ? 'bg-purple-500/20 text-purple-200 border-purple-400/40'
                              : 'bg-slate-800 text-slate-300 border-slate-700'
                          }`}
                        >
                          {node.groundDomain}
                        </span>
                      )}
                      {mod.isolatedBarrier && (
                        <span className="px-1.5 py-0.2 rounded bg-purple-500/25 text-purple-200 border border-purple-400/45 flex items-center gap-0.5">
                          <Shield className="w-2.5 h-2.5" />
                          {mod.isolationRating || '2.5kV'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Node Body: Left & Right Edge Ports */}
                  <div className="relative px-3 py-2.5 flex justify-between gap-4 min-h-[76px]">
                    {/* Vertical Galvanic Isolation Barrier Line */}
                    {mod.isolatedBarrier && (
                      <div
                        className="absolute top-1 bottom-1 left-1/2 -translate-x-1/2 border-l-2 border-dashed border-purple-400/45 pointer-events-none"
                        title="Galvanic Isolation Barrier"
                      />
                    )}

                    {/* Left Edge Ports */}
                    <div className="flex flex-col gap-2 min-w-0">
                      {leftPorts.map((port) => {
                        const color = BUS_STYLES[port.bus]?.color || '#38bdf8';
                        const hasHidden = hiddenConnectedPorts.has(`${node.id}:${port.id}`);
                        return (
                          <div key={port.id} className="flex items-center gap-1.5 text-[11px] font-mono">
                            <div
                              ref={(el) => {
                                const k = `${node.id}:${port.id}`;
                                if (el) portDotRefs.current.set(k, el);
                                else portDotRefs.current.delete(k);
                              }}
                              onMouseDown={(e) => startWireFromPort(e, node.id, port.id, port.bus)}
                              onMouseUp={(e) => finishWireOnPort(e, node.id, port.id)}
                              style={{
                                backgroundColor: color,
                                marginLeft: '-19px',
                              }}
                              className={`w-3 h-3 rounded-full border-2 border-slate-950 cursor-crosshair shrink-0 hover:scale-125 transition-transform ${
                                hasHidden ? 'ring-2 ring-amber-400' : ''
                              }`}
                              title={`${port.label} (${port.bus} ${port.role}${
                                hasHidden ? ' · has hidden wire' : ''
                              }) — drag to wire`}
                            />
                            <span className="text-slate-200 truncate">{port.label}</span>
                            {port.required && <span className="text-rose-400 text-[9px]">*</span>}
                          </div>
                        );
                      })}
                    </div>

                    {/* Right Edge Ports */}
                    <div className="flex flex-col gap-2 items-end min-w-0 ml-auto">
                      {rightPorts.map((port) => {
                        const color = BUS_STYLES[port.bus]?.color || '#38bdf8';
                        const hasHidden = hiddenConnectedPorts.has(`${node.id}:${port.id}`);
                        return (
                          <div key={port.id} className="flex items-center gap-1.5 text-[11px] font-mono">
                            {port.required && <span className="text-rose-400 text-[9px]">*</span>}
                            <span className="text-slate-200 truncate">{port.label}</span>
                            <div
                              ref={(el) => {
                                const k = `${node.id}:${port.id}`;
                                if (el) portDotRefs.current.set(k, el);
                                else portDotRefs.current.delete(k);
                              }}
                              onMouseDown={(e) => startWireFromPort(e, node.id, port.id, port.bus)}
                              onMouseUp={(e) => finishWireOnPort(e, node.id, port.id)}
                              style={{
                                backgroundColor: color,
                                marginRight: '-19px',
                              }}
                              className={`w-3 h-3 rounded-full border-2 border-slate-950 cursor-crosshair shrink-0 hover:scale-125 transition-transform ${
                                hasHidden ? 'ring-2 ring-amber-400' : ''
                              }`}
                              title={`${port.label} (${port.bus} ${port.role}${
                                hasHidden ? ' · has hidden wire' : ''
                              }) — drag to wire`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </main>

        {/* RIGHT SIDEBAR: INSPECTOR */}
        {rightCollapsed ? (
          <aside className="w-10 bg-slate-900/90 border-l border-slate-800 flex flex-col items-center py-3 gap-3 shrink-0 z-10">
            <button
              onClick={() => setRightCollapsed(false)}
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
              title="Expand Inspector"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div
              className="text-[10px] font-semibold uppercase tracking-widest text-slate-400"
              style={{ writingMode: 'vertical-rl' }}
            >
              Inspector · ERC ({erc.errors.length})
            </div>
          </aside>
        ) : (
          <aside
            style={{ width: `${rightWidth}px` }}
            className="bg-slate-900/95 border-l border-slate-800 flex flex-col shrink-0 z-10 relative"
          >
            {/* Left Resize Handle */}
            <div
              onMouseDown={(e) =>
                setDragState({ type: 'resize-right', startX: e.clientX, origW: rightWidth })
              }
              className="w-1.5 hover:bg-sky-400/50 cursor-col-resize absolute top-0 left-0 bottom-0 transition z-20"
              title="Drag to resize Inspector"
            />

            {/* Inspector Tabs */}
            <div className="px-3 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1">
                {[
                  { id: 'config', label: 'Config', icon: Sliders },
                  { id: 'related', label: 'Related', icon: Layers },
                  { id: 'erc', label: `ERC (${erc.errors.length})`, icon: Zap },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = inspectorTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setInspectorTab(tab.id)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition border ${
                        active
                          ? 'bg-slate-800 text-white border-slate-600'
                          : 'text-slate-400 border-transparent hover:text-slate-200 hover:bg-slate-800/40'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={() => setRightCollapsed(true)}
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300"
                title="Shrink Inspector sidebar"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Selected Wire Inspector Banner */}
            {selectedEdge && (
              <div className="m-3 p-3.5 rounded-xl bg-slate-950 border border-sky-500/50 space-y-2.5 shrink-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-sky-300">Selected Wire</span>
                  <button
                    onClick={() => setSelectedEdgeId(null)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-[11px] font-mono text-slate-300">
                  {selectedEdge.fromNode}.{selectedEdge.fromPort} &rarr; {selectedEdge.toNode}.{selectedEdge.toPort}
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-slate-400 block">
                    EMC / Intentional Ground Joint Mode
                  </label>
                  <select
                    value={selectedEdge.jointMode || 'none'}
                    onChange={(e) => updateEdgeJoint(selectedEdge.id, e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                  >
                    {EMC_JOINT_MODES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={() => deleteEdge(selectedEdge.id)}
                  className="w-full py-1.5 rounded-md bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-xs font-medium text-rose-200 flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Wire
                </button>
              </div>
            )}

            {/* Inspector Scroll Body */}
            <div
              className="flex-1 overflow-y-auto p-3.5 space-y-3"
              style={{ scrollbarGutter: 'stable' }}
            >
              {/* TAB 1: CONFIG */}
              {inspectorTab === 'config' && (
                <>
                  {!selectedNode || !selectedMod ? (
                    <div className="p-4 rounded-xl bg-slate-950/70 border border-dashed border-slate-800 text-xs text-slate-400 text-center">
                      Select any hardware block on the canvas to configure its variant, I2C address, ground domain, and pin layout.
                    </div>
                  ) : (
                    <>
                      {/* Block Header & Actions */}
                      <div className="space-y-2 pb-1">
                        <div>
                          <div className="text-sm font-bold text-white leading-snug">
                            {selectedMod.name}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                            {selectedNode.id} · v{selectedMod.version} · {selectedMod.category}
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <button
                            onClick={toggleAllSections}
                            className="text-[11px] text-slate-400 hover:text-slate-200 underline underline-offset-2"
                          >
                            {allSectionsCollapsed ? 'Expand all sections' : 'Collapse all sections'}
                          </button>
                          <div className="flex items-center gap-1.5">
                            {apiStatus === 'connected' && (
                              <button
                                onClick={() => handleSaveBlockToDisk(selectedMod, 'library')}
                                disabled={isSyncingDisk}
                                className="px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-[11px] text-emerald-200 flex items-center gap-1"
                                title="Save block YAML directly to library/modules/ on disk"
                              >
                                <HardDrive className="w-3 h-3" />
                                To Lib
                              </button>
                            )}
                            <button
                              onClick={() => handleExportBlock(selectedMod, 'yaml')}
                              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-200 flex items-center gap-1"
                              title="Export block YAML"
                            >
                              <Download className="w-3 h-3" />
                              YAML
                            </button>
                            <button
                              onClick={() => handleExportBlock(selectedMod, 'json')}
                              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-200"
                              title="Export block JSON"
                            >
                              JSON
                            </button>
                            <button
                              onClick={() => deleteNode(selectedNode.id)}
                              className="p-1.5 rounded bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300"
                              title="Delete block from sheet"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Collapsible 1: Overview & Variant */}
                      <div className="rounded-xl bg-slate-950/90 border border-slate-800 overflow-hidden">
                        <button
                          onClick={() => toggleSection('overview')}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between text-left bg-slate-900/60 hover:bg-slate-900 transition"
                        >
                          <span className="text-xs font-semibold text-slate-200">
                            Overview &amp; Variant
                          </span>
                          <div className="flex items-center gap-2">
                            {selectedMod.variants && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 text-[10px] font-mono">
                                {selectedMod.variants.find((v) => v.id === selectedNode.variant)?.label || 'Base'}
                              </span>
                            )}
                            {collapsedSections.overview ? (
                              <ChevronDown className="w-4 h-4 text-slate-400" />
                            ) : (
                              <ChevronUp className="w-4 h-4 text-slate-400" />
                            )}
                          </div>
                        </button>
                        {!collapsedSections.overview && (
                          <div className="p-3.5 space-y-3 border-t border-slate-800/80">
                            <p className="text-xs text-slate-300 leading-relaxed">
                              {selectedMod.description}
                            </p>
                            {selectedMod.variants && selectedMod.variants.length > 0 && (
                              <div className="space-y-1.5">
                                <label className="text-[11px] font-medium text-slate-400 block">
                                  Board Variant (YAML extends)
                                </label>
                                <select
                                  value={selectedNode.variant || selectedMod.variants[0].id}
                                  onChange={(e) =>
                                    updateNodeConfig(selectedNode.id, { variant: e.target.value })
                                  }
                                  className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-400"
                                >
                                  {selectedMod.variants.map((v) => (
                                    <option key={v.id} value={v.id}>
                                      {v.label} (3.3V {v.max3v3Ma}mA · {v.uartCount} UART)
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Collapsible 2: Ground & Bus Addressing */}
                      <div className="rounded-xl bg-slate-950/90 border border-slate-800 overflow-hidden">
                        <button
                          onClick={() => toggleSection('addressing')}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between text-left bg-slate-900/60 hover:bg-slate-900 transition"
                        >
                          <span className="text-xs font-semibold text-slate-200">
                            Ground &amp; Bus Addressing
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-mono">
                              {selectedNode.groundDomain || 'GND_SYS'}
                            </span>
                            {selectedMod.hasI2cAddress && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 text-[10px] font-mono">
                                {selectedNode.i2cAddr || selectedMod.defaultI2cAddr}
                              </span>
                            )}
                            {collapsedSections.addressing ? (
                              <ChevronDown className="w-4 h-4 text-slate-400" />
                            ) : (
                              <ChevronUp className="w-4 h-4 text-slate-400" />
                            )}
                          </div>
                        </button>
                        {!collapsedSections.addressing && (
                          <div className="p-3.5 space-y-3.5 border-t border-slate-800/80">
                            <div className="space-y-1.5">
                              <label className="text-[11px] font-medium text-slate-400 block">
                                Reference Ground Domain
                              </label>
                              <select
                                value={selectedNode.groundDomain || 'GND_SYS'}
                                onChange={(e) =>
                                  updateNodeConfig(selectedNode.id, { groundDomain: e.target.value })
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-purple-400"
                              >
                                {GROUND_DOMAINS.map((g) => (
                                  <option key={g.id} value={g.id}>
                                    {g.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {selectedMod.hasI2cAddress && (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <label className="text-[11px] font-medium text-slate-400">
                                    7-Bit I2C Address
                                  </label>
                                  <span className="text-[10px] font-mono text-slate-500">
                                    {selectedMod.validI2cAddrs?.length || 0} valid options
                                  </span>
                                </div>
                                {Array.isArray(selectedMod.validI2cAddrs) &&
                                selectedMod.validI2cAddrs.length > 0 ? (
                                  <>
                                    <select
                                      value={selectedNode.i2cAddr || selectedMod.defaultI2cAddr}
                                      onChange={(e) =>
                                        updateNodeConfig(selectedNode.id, { i2cAddr: e.target.value })
                                      }
                                      className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 text-xs font-mono text-sky-200 focus:outline-none focus:border-sky-400"
                                    >
                                      {selectedMod.validI2cAddrs.map((addr) => {
                                        const users = (usedI2cAddrs.get(addr.toLowerCase()) || []).filter(
                                          (id) => id !== selectedNode.id
                                        );
                                        return (
                                          <option key={addr} value={addr}>
                                            {addr}
                                            {users.length > 0 ? ` (in use by ${users.join(', ')})` : ''}
                                          </option>
                                        );
                                      })}
                                    </select>
                                    <div className="flex flex-wrap gap-1.5">
                                      {selectedMod.validI2cAddrs.map((addr) => {
                                        const isCurrent =
                                          (selectedNode.i2cAddr || selectedMod.defaultI2cAddr)?.toLowerCase() ===
                                          addr.toLowerCase();
                                        const inUseElsewhere = (
                                          usedI2cAddrs.get(addr.toLowerCase()) || []
                                        ).some((id) => id !== selectedNode.id);
                                        return (
                                          <button
                                            key={addr}
                                            onClick={() =>
                                              updateNodeConfig(selectedNode.id, { i2cAddr: addr })
                                            }
                                            className={`px-2 py-1 rounded text-[11px] font-mono border transition ${
                                              isCurrent
                                                ? 'bg-sky-500/25 border-sky-400 text-sky-100 font-semibold'
                                                : inUseElsewhere
                                                ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                                                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                                            }`}
                                            title={
                                              inUseElsewhere
                                                ? 'Address already used on this sheet'
                                                : `Set I2C address to ${addr}`
                                            }
                                          >
                                            {addr}
                                          </button>
                                        );
                                      })}
                                    </div>
                                    {selectedMod.i2cStrapHint && (
                                      <div className="text-[11px] text-slate-400">
                                        {selectedMod.i2cStrapHint}
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <input
                                    type="text"
                                    value={selectedNode.i2cAddr || ''}
                                    onChange={(e) =>
                                      updateNodeConfig(selectedNode.id, { i2cAddr: e.target.value })
                                    }
                                    placeholder="0x40"
                                    className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 text-xs font-mono text-sky-200"
                                  />
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Collapsible 3: Pin Order & Side Layout */}
                      {(() => {
                        const eff = getEffectivePorts(selectedNode, selectedMod);
                        const leftList = eff.filter((p) => p.side === 'left');
                        const rightList = eff.filter((p) => p.side === 'right');

                        const renderEdgeGroup = (side, title, list) => (
                          <div
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                              e.preventDefault();
                              if (draggedPinId) {
                                dropPinOnto(selectedNode.id, draggedPinId, side, null);
                                setDraggedPinId(null);
                              }
                            }}
                            className="space-y-1.5"
                          >
                            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-0.5">
                              <span>{title}</span>
                              <span className="font-mono text-slate-500">{list.length}</span>
                            </div>
                            {list.length === 0 ? (
                              <div className="p-2.5 rounded-lg border border-dashed border-slate-800 text-[11px] text-slate-500 text-center">
                                Drop pins here
                              </div>
                            ) : (
                              list.map((pin, idx) => (
                                <div
                                  key={pin.id}
                                  draggable
                                  onDragStart={() => setDraggedPinId(pin.id)}
                                  onDragEnd={() => setDraggedPinId(null)}
                                  onDragOver={(e) => e.preventDefault()}
                                  onDrop={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    if (draggedPinId) {
                                      dropPinOnto(selectedNode.id, draggedPinId, side, pin.id);
                                      setDraggedPinId(null);
                                    }
                                  }}
                                  className="px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <GripVertical className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                    <span
                                      className="w-2.5 h-2.5 rounded-full shrink-0"
                                      style={{
                                        backgroundColor: BUS_STYLES[pin.bus]?.color || '#38bdf8',
                                      }}
                                    />
                                    <span className="text-xs font-mono text-slate-100 truncate">
                                      {pin.label}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {idx > 0 && (
                                      <button
                                        onClick={() => movePinStep(selectedNode.id, pin.id, side, -1)}
                                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                                        title="Move pin up"
                                      >
                                        <ChevronUp className="w-3 h-3" />
                                      </button>
                                    )}
                                    {idx < list.length - 1 && (
                                      <button
                                        onClick={() => movePinStep(selectedNode.id, pin.id, side, 1)}
                                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                                        title="Move pin down"
                                      >
                                        <ChevronDown className="w-3 h-3" />
                                      </button>
                                    )}
                                    <button
                                      onClick={() =>
                                        movePinSide(
                                          selectedNode.id,
                                          pin.id,
                                          side === 'left' ? 'right' : 'left'
                                        )
                                      }
                                      className="px-2 py-1 rounded bg-slate-800 hover:bg-sky-500/25 border border-slate-700 text-[11px] font-medium text-sky-200"
                                      title={`Move ${pin.label} to ${side === 'left' ? 'right' : 'left'} edge`}
                                    >
                                      {side === 'left' ? 'Right →' : '← Left'}
                                    </button>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        );

                        return (
                          <div className="rounded-xl bg-slate-950/90 border border-slate-800 overflow-hidden">
                            <button
                              onClick={() => toggleSection('pins')}
                              className="w-full px-3.5 py-2.5 flex items-center justify-between text-left bg-slate-900/60 hover:bg-slate-900 transition"
                            >
                              <span className="text-xs font-semibold text-slate-200">
                                Pin Order &amp; Side Layout
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-mono">
                                  {eff.length} pins
                                </span>
                                {collapsedSections.pins ? (
                                  <ChevronDown className="w-4 h-4 text-slate-400" />
                                ) : (
                                  <ChevronUp className="w-4 h-4 text-slate-400" />
                                )}
                              </div>
                            </button>
                            {!collapsedSections.pins && (
                              <div className="p-3.5 space-y-3 border-t border-slate-800/80">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] text-slate-400">
                                    Drag pins to reorder or swap edges
                                  </span>
                                  <button
                                    onClick={() => resetPinLayout(selectedNode.id)}
                                    className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-300 flex items-center gap-1"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    Reset
                                  </button>
                                </div>
                                {renderEdgeGroup('left', 'Left Edge', leftList)}
                                {renderEdgeGroup('right', 'Right Edge', rightList)}
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Collapsible 4: Datasheets & Docs */}
                      <div className="rounded-xl bg-slate-950/90 border border-slate-800 overflow-hidden">
                        <button
                          onClick={() => toggleSection('docs')}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between text-left bg-slate-900/60 hover:bg-slate-900 transition"
                        >
                          <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                            <BookOpen className="w-3.5 h-3.5 text-sky-400" />
                            Datasheets &amp; Docs
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-mono">
                              {(selectedMod.docs || []).length}
                            </span>
                            {collapsedSections.docs ? (
                              <ChevronDown className="w-4 h-4 text-slate-400" />
                            ) : (
                              <ChevronUp className="w-4 h-4 text-slate-400" />
                            )}
                          </div>
                        </button>
                        {!collapsedSections.docs && (
                          <div className="p-3.5 space-y-2 border-t border-slate-800/80">
                            {(selectedMod.docs || []).length === 0 ? (
                              <div className="text-xs text-slate-500">No linked datasheets yet.</div>
                            ) : (
                              selectedMod.docs.map((doc, i) => (
                                <a
                                  key={i}
                                  href={doc.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-sky-300 flex items-center justify-between gap-2 transition"
                                >
                                  <span className="truncate">{doc.title}</span>
                                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                </a>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </>
              )}

              {/* TAB 2: RELATED BLOCKS */}
              {inspectorTab === 'related' && (
                <div className="space-y-3">
                  {!selectedNode || !selectedMod ? (
                    <div className="p-4 rounded-xl bg-slate-950/70 border border-dashed border-slate-800 text-xs text-slate-400 text-center">
                      Select a block on the canvas to see compatible alternatives and related hardware blocks.
                    </div>
                  ) : (selectedMod.related || []).length === 0 ? (
                    <div className="p-4 rounded-xl bg-slate-950/70 border border-dashed border-slate-800 text-xs text-slate-400 text-center">
                      No related alternative blocks listed for <span className="text-slate-200">{selectedMod.name}</span>.
                    </div>
                  ) : (
                    selectedMod.related.map((relId) => {
                      const relMod = moduleLibrary[relId];
                      if (!relMod) return null;
                      return (
                        <div
                          key={relId}
                          className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5"
                        >
                          <div>
                            <div className="text-xs font-bold text-white">{relMod.name}</div>
                            <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                              {relMod.description}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => swapRelatedBlock(selectedNode.id, relId)}
                              className="flex-1 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-medium text-sky-200 transition"
                            >
                              Swap on Canvas
                            </button>
                            <button
                              onClick={() => addModuleToCanvas(relId)}
                              className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200"
                            >
                              Add New
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* TAB 3: ERC & ISOLATION REPORT */}
              {inspectorTab === 'erc' && (
                <div className="space-y-3">
                  {erc.errors.length === 0 && erc.intentionalJoints.length === 0 ? (
                    <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-xs text-emerald-200 flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                      <div>
                        <div className="font-semibold">All Electrical &amp; Isolation Rules Passed</div>
                        <div className="text-emerald-300/80 mt-0.5">
                          No bus conflicts, voltage mismatches, I2C collisions, or galvanic isolation breaches detected on {activeSheet.name}.
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      {erc.errors.map((err, i) => (
                        <div
                          key={`err_${i}`}
                          onClick={() => {
                            if (err.nodeIds?.[0]) setSelectedNodeId(err.nodeIds[0]);
                          }}
                          className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/50 text-xs text-rose-200 flex items-start gap-2 cursor-pointer hover:bg-rose-950/60"
                        >
                          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                          <div>
                            <div className="font-semibold uppercase text-[10px] tracking-wider text-rose-300">
                              {err.type.replace(/_/g, ' ')}
                            </div>
                            <div className="mt-0.5 leading-relaxed">{err.message}</div>
                          </div>
                        </div>
                      ))}

                      {erc.intentionalJoints.map((adv, i) => (
                        <div
                          key={`adv_${i}`}
                          onClick={() => {
                            if (adv.edgeId) setSelectedEdgeId(adv.edgeId);
                            else if (adv.nodeIds?.[0]) setSelectedNodeId(adv.nodeIds[0]);
                          }}
                          className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/45 text-xs text-amber-200 flex items-start gap-2 cursor-pointer hover:bg-amber-950/60"
                        >
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                          <div>
                            <div className="font-semibold uppercase text-[10px] tracking-wider text-amber-300">
                              EMC Advisory
                            </div>
                            <div className="mt-0.5 leading-relaxed">{adv.message}</div>
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* ====================================================================
          BOTTOM OUTPUT DRAWER (YAML / BOM / LINUX DTS / PYTHON TEST)
      ==================================================================== */}
      {drawerOpen && (
        <section className="h-60 bg-slate-900 border-t border-slate-800 flex flex-col shrink-0 z-20">
          <div className="px-3.5 py-2 border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {[
                {
                  id: 'yaml',
                  label: `projects/${slugifyId(projectName, 'project')}/sheets/${sheetId}.yaml`,
                },
                { id: 'bom', label: 'Aggregated BOM (CSV)' },
                { id: 'dts', label: 'Linux Device Tree (.dts)' },
                { id: 'py', label: 'Bring-Up Test (.py)' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setDrawerTab(t.id)}
                  className={`px-2.5 py-1 rounded text-xs font-mono whitespace-nowrap transition ${
                    drawerTab === t.id
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => copyArtifactText(drawerTab, artifacts[drawerTab])}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 flex items-center gap-1"
              >
                {copiedKey === drawerTab ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
              <button
                onClick={() => {
                  const extMap = { yaml: 'yaml', bom: 'csv', dts: 'dts', py: 'py' };
                  triggerFileDownload(
                    artifacts[drawerTab] + '\n',
                    `${sheetId}.${extMap[drawerTab]}`
                  );
                }}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
              <button
                onClick={() => setDrawerOpen(false)}
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <pre className="flex-1 overflow-auto p-3.5 bg-slate-950 text-xs font-mono text-emerald-200/90 leading-relaxed select-text">
            {artifacts[drawerTab]}
          </pre>
        </section>
      )}

      {/* ====================================================================
          PROJECTS & READ-ONLY DEMOS MANAGER MODAL
      ==================================================================== */}
      {projectModalOpen && (
        <div
          onClick={() => setProjectModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
          >
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <FolderOpen className="w-4 h-4 text-sky-400" />
                <div>
                  <h2 className="text-sm font-bold text-white">Projects &amp; Read-Only Demos</h2>
                  <p className="text-[11px] text-slate-400">
                    {apiStatus === 'connected'
                      ? `Connected to ${apiRepoRoot}`
                      : 'Disk API offline — run "python3 tools/local_api.py" to open/save projects/ on disk'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setProjectModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="px-5 pt-3 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setProjectModalTab('working')}
                  className={`px-3 py-2 text-xs font-semibold border-b-2 transition ${
                    projectModalTab === 'working'
                      ? 'border-emerald-400 text-emerald-200'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Working Projects (`projects/` · {diskProjects.length})
                </button>
                <button
                  onClick={() => setProjectModalTab('demos')}
                  className={`px-3 py-2 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 ${
                    projectModalTab === 'demos'
                      ? 'border-purple-400 text-purple-200'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Lock className="w-3 h-3" />
                  Read-Only Demos (`demos/` ·{' '}
                  {diskDemos.length +
                    Object.values(PRESETS).filter(
                      (p) => !diskDemos.some((d) => d.slug === p.sheetId)
                    ).length}
                  )
                </button>
              </div>
              <button
                onClick={() => refreshLocalApi(false)}
                className="mb-1.5 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-200 flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                Refresh Disk
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {projectModalTab === 'working' ? (
                <>
                  {/* Create New Working Project Form */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                    <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                      <FolderPlus className="w-3.5 h-3.5 text-emerald-400" />
                      Create New Working Project in <span className="font-mono text-emerald-300">projects/</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newProjNameInput}
                        onChange={(e) => setNewProjNameInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && newProjNameInput.trim()) {
                            handleCreateWorkingProject(newProjNameInput);
                          }
                        }}
                        placeholder="e.g. greenhouse_controller"
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-md px-3 py-1.5 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                      />
                      <button
                        onClick={() => handleCreateWorkingProject(newProjNameInput)}
                        disabled={
                          !newProjNameInput.trim() ||
                          isExistingProjectSlug(newProjNameInput) ||
                          isSyncingDisk
                        }
                        className="px-3 py-1.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-semibold text-emerald-100 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Create Project
                      </button>
                    </div>
                    {newProjNameInput.trim() && (
                      <div className="text-[11px] font-mono">
                        {isExistingProjectSlug(newProjNameInput) ? (
                          <span className="text-rose-400">
                            Conflict: projects/{slugifyId(newProjNameInput, '')}/ already exists!
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            Will create: projects/{slugifyId(newProjNameInput, '')}/
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Disk Working Projects List */}
                  {apiStatus !== 'connected' ? (
                    <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 text-xs text-amber-200 space-y-2">
                      <div className="font-semibold">Local Disk API is not running</div>
                      <p className="text-amber-200/80 leading-relaxed">
                        Start the local Python API from your repository root to open and save real
                        folders inside <code className="font-mono">projects/</code>:
                      </p>
                      <pre className="p-2.5 rounded bg-slate-950 border border-slate-800 text-emerald-300 font-mono text-[11px] select-text">
                        python3 tools/local_api.py
                      </pre>
                    </div>
                  ) : diskProjects.length === 0 ? (
                    <div className="p-5 rounded-xl bg-slate-950 border border-dashed border-slate-800 text-xs text-slate-400 text-center">
                      No project folders found in <code className="font-mono">projects/</code> yet.
                      Create one above or clone a read-only demo.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {diskProjects.map((p) => {
                        const isOpen = !isDemoProject && diskProjectSlug === p.slug;
                        return (
                          <div
                            key={p.slug}
                            className={`p-3.5 rounded-xl bg-slate-950 border flex items-center justify-between gap-3 ${
                              isOpen ? 'border-emerald-400/60' : 'border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-white truncate">{p.name}</span>
                                {isOpen && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono">
                                    Active
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                                projects/{p.slug}/ · {p.sheet_count} sheet
                                {p.sheet_count === 1 ? '' : 's'}
                              </div>
                            </div>
                            <button
                              onClick={() => handleLoadDiskProject(p.slug)}
                              disabled={isSyncingDisk}
                              className="px-3 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-xs font-semibold text-sky-100 shrink-0"
                            >
                              Open from Disk
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-500/35 text-xs text-purple-200 flex items-start gap-2">
                    <Lock className="w-4 h-4 shrink-0 mt-0.5 text-purple-300" />
                    <div>
                      Demo projects are <strong>read-only</strong> and cannot be overwritten. Open
                      any demo to inspect it, or click <strong>Clone to projects/</strong> to save a
                      writable working copy.
                    </div>
                  </div>

                  {/* Disk Demos in demos/ */}
                  {diskDemos.map((d) => (
                    <div
                      key={`disk_demo_${d.slug}`}
                      className="p-3.5 rounded-xl bg-slate-950 border border-purple-500/30 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{d.name}</div>
                        <div className="text-[11px] font-mono text-purple-300 mt-0.5">
                          demos/{d.slug}/ · {d.sheet_count} sheet{d.sheet_count === 1 ? '' : 's'} ·
                          Read-Only
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => handleOpenDiskDemo(d.slug)}
                          disabled={isSyncingDisk}
                          className="px-2.5 py-1.5 rounded-md bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/50 text-xs font-semibold text-purple-100"
                        >
                          Open Read-Only
                        </button>
                        <button
                          onClick={() => handleCloneDiskDemo(d.slug)}
                          disabled={isSyncingDisk}
                          className="px-2.5 py-1.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-semibold text-emerald-100"
                        >
                          Clone to projects/
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Built-In Read-Only Demos (only shown when not already seeded in demos/) */}
                  {Object.entries(PRESETS)
                    .filter(([, p]) => !diskDemos.some((d) => d.slug === p.sheetId))
                    .map(([key, p]) => (
                    <div
                      key={`builtin_${key}`}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{p.name}</div>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                          built-in demo · {p.nodes.length} blocks · {p.edges.length} wires ·
                          Read-Only
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => handleOpenBuiltinDemo(key)}
                          className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200"
                        >
                          Open Read-Only
                        </button>
                        <button
                          onClick={() => {
                            const demoSheet = normalizeSheetEdgesForLibrary(
                              {
                                id: p.sheetId,
                                name: p.name.replace(/\s*\([^)]*\)\s*$/, ''),
                                nodes: p.nodes.map((n) => ({ ...n })),
                                edges: p.edges.map((e) => ({ ...e })),
                              },
                              moduleLibrary
                            );
                            let suggested = slugifyId(p.sheetId, 'my_project');
                            let n = 2;
                            while (isExistingProjectSlug(suggested)) {
                              suggested = `${slugifyId(p.sheetId, 'my_project')}_${n}`;
                              n += 1;
                            }
                            setCloneNameInput(suggested);
                            setCloneModalState({
                              sourceName: p.name,
                              sheets: [demoSheet],
                              customModules: {},
                              activeSheetId: demoSheet.id,
                            });
                          }}
                          className="px-2.5 py-1.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-semibold text-emerald-100"
                        >
                          Clone to projects/
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          CLONE READ-ONLY DEMO TO WORKING PROJECT MODAL
      ==================================================================== */}
      {cloneModalState && (
        <div
          onClick={() => setCloneModalState(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <FolderPlus className="w-4 h-4 text-emerald-400" />
                Clone Demo to Working Project
              </div>
              <button
                onClick={() => setCloneModalState(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Create a writable copy of <span className="text-white font-semibold">{cloneModalState.sourceName}</span>{' '}
              inside <code className="font-mono text-emerald-300">projects/</code>. Existing
              directories are protected from accidental overwrite.
            </p>
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-400 block">
                New Working Directory Name
              </label>
              <input
                type="text"
                autoFocus
                value={cloneNameInput}
                onChange={(e) => setCloneNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && cloneNameInput.trim() && !isExistingProjectSlug(cloneNameInput)) {
                    handleCreateWorkingProject(cloneNameInput, cloneModalState);
                  }
                }}
                className={`w-full bg-slate-950 border rounded-md px-3 py-2 text-xs font-mono text-white focus:outline-none ${
                  isExistingProjectSlug(cloneNameInput)
                    ? 'border-rose-500'
                    : 'border-slate-700 focus:border-emerald-400'
                }`}
              />
              {cloneNameInput.trim() && (
                <div className="text-[11px] font-mono">
                  {isExistingProjectSlug(cloneNameInput) ? (
                    <span className="text-rose-400">
                      Conflict: projects/{slugifyId(cloneNameInput, '')}/ already exists!
                    </span>
                  ) : (
                    <span className="text-slate-400">
                      Destination: projects/{slugifyId(cloneNameInput, '')}/
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setCloneModalState(null)}
                className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={() => handleCreateWorkingProject(cloneNameInput, cloneModalState)}
                disabled={
                  !cloneNameInput.trim() ||
                  isExistingProjectSlug(cloneNameInput) ||
                  isSyncingDisk
                }
                className="px-3.5 py-1.5 rounded-md bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/60 text-xs font-semibold text-emerald-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isSyncingDisk ? 'Creating…' : 'Create & Open Copy'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          DELETE / CLEAR SHEET CONFIRMATION MODAL
      ==================================================================== */}
      {deleteSheetModalTarget && (
        <div
          onClick={() => setDeleteSheetModalTarget(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-rose-500/50 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-300 shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">
                    {deleteSheetModalTarget.isOnlySheet
                      ? 'Clear All Contents on Sheet?'
                      : 'Delete Sheet From Project?'}
                  </h2>
                  <p className="text-[11px] font-mono text-slate-400">
                    sheets/{deleteSheetModalTarget.id}.yaml
                  </p>
                </div>
              </div>
              <button
                onClick={() => setDeleteSheetModalTarget(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
              <div className="text-slate-200">
                {deleteSheetModalTarget.isOnlySheet ? (
                  <>
                    This is the only sheet in the project. Clearing{' '}
                    <span className="font-bold text-white">"{deleteSheetModalTarget.name}"</span>{' '}
                    will remove all blocks and wires from it.
                  </>
                ) : (
                  <>
                    This will permanently remove{' '}
                    <span className="font-bold text-white">"{deleteSheetModalTarget.name}"</span>{' '}
                    from your project (not just close the tab) and delete{' '}
                    <code className="font-mono text-rose-300">
                      sheets/{deleteSheetModalTarget.id}.yaml
                    </code>{' '}
                    when you save to disk.
                  </>
                )}
              </div>
              <div className="text-[11px] font-mono text-slate-400 pt-1">
                Contains: {deleteSheetModalTarget.nodeCount} block
                {deleteSheetModalTarget.nodeCount === 1 ? '' : 's'} ·{' '}
                {deleteSheetModalTarget.edgeCount} wire
                {deleteSheetModalTarget.edgeCount === 1 ? '' : 's'}
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-emerald-950/35 border border-emerald-500/35 text-[11px] text-emerald-200 flex items-start gap-2">
              <History className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />
              <span>
                Safety net: an automatic recovery backup snapshot will be saved right before{' '}
                {deleteSheetModalTarget.isOnlySheet ? 'clearing' : 'deleting'}, and you can also
                press <kbd className="px-1 py-0.2 rounded bg-slate-800 font-mono">Ctrl+Z</kbd> to
                undo.
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setDeleteSheetModalTarget(null)}
                className="px-3.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={() => executeDeleteSheet(deleteSheetModalTarget.id)}
                className="px-3.5 py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 border border-rose-400/50 text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deleteSheetModalTarget.isOnlySheet ? 'Yes, Clear Sheet' : 'Yes, Delete Sheet'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          AUTO-BACKUPS & RECOVERY MODAL
      ==================================================================== */}
      {backupsModalOpen && (
        <div
          onClick={() => setBackupsModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
          >
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <History className="w-4 h-4 text-amber-300" />
                <div>
                  <h2 className="text-sm font-bold text-white">Auto-Backups &amp; Recovery</h2>
                  <p className="text-[11px] text-slate-400">
                    Snapshots save automatically 6s after edits, before deleting sheets, and before
                    page refreshes.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    recordBackupSnapshot('Manual checkpoint', { force: true, pushToDisk: true });
                    showToast('Saved manual backup snapshot');
                  }}
                  className="px-2.5 py-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-semibold text-emerald-100 flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Snapshot Now
                </button>
                <button
                  onClick={() => setBackupsModalOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="px-5 pt-3 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setBackupsModalTab('browser')}
                  className={`px-3 py-2 text-xs font-semibold border-b-2 transition ${
                    backupsModalTab === 'browser'
                      ? 'border-amber-400 text-amber-200'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Browser Auto-Backups ({browserBackups.length})
                </button>
                <button
                  onClick={() => {
                    setBackupsModalTab('disk');
                    if (apiStatus === 'connected' && !isDemoProject && diskProjectSlug) {
                      fetchDiskBackups(diskProjectSlug);
                    }
                  }}
                  className={`px-3 py-2 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 ${
                    backupsModalTab === 'disk'
                      ? 'border-emerald-400 text-emerald-200'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <HardDrive className="w-3 h-3" />
                  Disk Project Backups ({diskBackups.length})
                </button>
              </div>
              {lastAutoBackupAt && (
                <span className="mb-1.5 text-[11px] font-mono text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-slate-500" />
                  Last: {formatBackupTimestamp(lastAutoBackupAt)}
                </span>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
              {backupsModalTab === 'browser' ? (
                browserBackups.length === 0 ? (
                  <div className="p-6 rounded-xl bg-slate-950 border border-dashed border-slate-800 text-xs text-slate-400 text-center">
                    No browser recovery backups yet. Backups are saved automatically 6 seconds after
                    you edit a sheet, or click <strong>Save Snapshot Now</strong> above.
                  </div>
                ) : (
                  browserBackups.map((b) => (
                    <div
                      key={b.id}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-white truncate">
                            {b.projectName || 'Untitled Project'}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-medium text-amber-200">
                            {b.reason || 'Auto-save'}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 flex items-center gap-2 flex-wrap">
                          <span>{formatBackupTimestamp(b.timestamp)}</span>
                          <span>·</span>
                          <span>
                            {b.sheetCount ?? b.sheets?.length ?? 0} sheet
                            {(b.sheetCount ?? b.sheets?.length ?? 0) === 1 ? '' : 's'}
                          </span>
                          <span>·</span>
                          <span>{b.blockCount ?? 0} blocks</span>
                          <span>·</span>
                          <span>{b.wireCount ?? 0} wires</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => restoreFromBackupSnapshot(b, 'browser auto-backup')}
                          className="px-3 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-xs font-semibold text-sky-100 flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Restore
                        </button>
                        <button
                          onClick={() => deleteBrowserBackup(b.id)}
                          className="p-1.5 rounded-md bg-slate-900 hover:bg-rose-500/20 border border-slate-800 hover:border-rose-500/40 text-slate-400 hover:text-rose-300"
                          title="Delete this backup snapshot"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )
              ) : apiStatus !== 'connected' ? (
                <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 text-xs text-amber-200">
                  Local Disk API is offline. Start <code className="font-mono">python3 tools/local_api.py</code>{' '}
                  to view rolling backups stored inside <code className="font-mono">projects/&lt;name&gt;/.backups/</code>.
                </div>
              ) : isDemoProject || !diskProjectSlug ? (
                <div className="p-4 rounded-xl bg-slate-950 border border-dashed border-slate-800 text-xs text-slate-400 text-center">
                  Open or save a working project under <code className="font-mono">projects/</code>{' '}
                  to view its disk backup history in <code className="font-mono">.backups/</code>.
                </div>
              ) : diskBackups.length === 0 ? (
                <div className="p-5 rounded-xl bg-slate-950 border border-dashed border-slate-800 text-xs text-slate-400 text-center">
                  No disk backups recorded yet for{' '}
                  <code className="font-mono text-emerald-300">projects/{diskProjectSlug}/.backups/</code>.
                  Backups are created automatically on edits and before every disk save.
                </div>
              ) : (
                diskBackups.map((b) => (
                  <div
                    key={b.id}
                    className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-white truncate">
                          {b.projectName || diskProjectSlug}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-medium text-emerald-200">
                          {b.reason || 'disk_backup'}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 flex items-center gap-2 flex-wrap">
                        <span>{formatBackupTimestamp(b.timestamp)}</span>
                        <span>·</span>
                        <span>
                          {b.sheetCount} sheet{b.sheetCount === 1 ? '' : 's'}
                        </span>
                        <span>·</span>
                        <span>{b.blockCount} blocks</span>
                        <span>·</span>
                        <span>{b.wireCount} wires</span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleRestoreDiskBackup(diskProjectSlug, b.id)}
                      disabled={isSyncingDisk}
                      className="px-3 py-1.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-semibold text-emerald-100 flex items-center gap-1 shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Restore from Disk
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}