import React, {
  useState,
  useRef,
  useMemo,
  useEffect,
  useLayoutEffect,
  useCallback,
} from 'react';
import {
  Activity,
  AlertTriangle,
  Anchor,
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cpu,
  Eye,
  EyeOff,
  ExternalLink,
  FileCode,
  GitBranch,
  GripVertical,
  Layers,
  Maximize2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  Sliders,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

// ============================================================================
// 1. DESIGN TOKENS, BUS STYLES, GROUND DOMAINS & HOST VARIANTS
// ============================================================================

const BUS_STYLES = {
  POWER: {
    stroke: '#fb7185',
    dot: 'bg-rose-500 border-rose-200',
    category: 'power',
  },
  GND: {
    stroke: '#94a3b8',
    dot: 'bg-slate-400 border-slate-200',
    category: 'ground',
  },
  I2C: {
    stroke: '#38bdf8',
    dot: 'bg-sky-400 border-sky-100',
    category: 'signal',
  },
  '1-WIRE': {
    stroke: '#fbbf24',
    dot: 'bg-amber-400 border-amber-100',
    category: 'signal',
  },
  SPI: {
    stroke: '#a78bfa',
    dot: 'bg-violet-400 border-violet-100',
    category: 'signal',
  },
  UART: {
    stroke: '#34d399',
    dot: 'bg-emerald-400 border-emerald-100',
    category: 'signal',
  },
};

const GROUND_DOMAINS = {
  GND_SYS: {
    label: 'GND_SYS (Primary / Host Ground)',
    badge: 'bg-slate-800 text-slate-200 border-slate-600',
  },
  GND_ISO: {
    label: 'GND_ISO (Isolated Secondary Ground)',
    badge: 'bg-purple-500/20 text-purple-200 border-purple-400/40',
  },
  GND_FIELD: {
    label: 'GND_FIELD (Field / Chassis Earth)',
    badge: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  },
};

const JOINT_TYPES = {
  none: {
    label: 'Direct Copper Net (No Isolation Joint)',
    rating: '0Ω solid copper short',
  },
  ferrite_bead: {
    label: 'Ferrite Bead EMC Tie (BLM18PG121SN1)',
    rating: '120Ω @ 100MHz, 2A DC',
  },
  rc_snubber: {
    label: 'High-Voltage RC Bleed (1MΩ || 4.7nF Y2)',
    rating: '2.5kVrms AC ESD bleed',
  },
  zero_ohm_jumper: {
    label: '0Ω Debug Star-Point Jumper (DNP/Populated)',
    rating: '0603 star-ground test link',
  },
  chassis_star_bond: {
    label: 'Chassis Star-Ground Standoff Lug',
    rating: 'M3 plated mounting hole tie',
  },
};

const HOST_VARIANTS = {
  rpi_3b_plus: {
    id: 'rpi_3b_plus',
    name: 'Raspberry Pi 3B+ / 4B',
    extends: 'templates/rpi_40pin_base.yaml',
    max3v3Ma: 500,
    notes: 'Full 40-pin header: I2C1, SPI0, UART0 + mini-UART, 500mA 3.3V budget.',
  },
  rpi_zero_2w: {
    id: 'rpi_zero_2w',
    name: 'Raspberry Pi Zero 2W',
    extends: 'templates/rpi_40pin_base.yaml',
    max3v3Ma: 250,
    notes: 'Compact 40-pin header with tighter 250mA 3.3V PMIC rail budget.',
  },
  nxp_frdm_imx93: {
    id: 'nxp_frdm_imx93',
    name: 'NXP FRDM i.MX93',
    extends: 'templates/rpi_40pin_base.yaml',
    max3v3Ma: 600,
    notes: '40-pin Pi-compatible header with LPI2C, LPSPI, and CAN-FD muxing.',
  },
};

// ============================================================================
// 2. HARDWARE MODULE CATALOG
// ============================================================================

const MODULE_LIBRARY = {
  rpi_40pin_host: {
    id: 'rpi_40pin_host',
    name: '40-Pin Linux Host Header',
    version: '1.1.0',
    category: 'Compute Host',
    inRepoYaml: true,
    isolatedBarrier: false,
    defaultGround: 'GND_SYS',
    description:
      '40-pin SBC host interface providing 5V/3.3V rails, system ground, I2C1, SPI0, and UART0.',
    tags: ['host', 'raspberry-pi', 'imx93', 'i2c', 'spi', 'uart', '40-pin'],
    ports: [
      { id: 'P_5V', label: '5V_RAIL', bus: 'POWER', dir: 'out', side: 'right', voltage: 5.0 },
      { id: 'P_3V3', label: '3V3_SYS', bus: 'POWER', dir: 'out', side: 'right', voltage: 3.3 },
      { id: 'P_GND', label: 'GND_SYS', bus: 'GND', dir: 'inout', side: 'right' },
      { id: 'I2C1', label: 'I2C1_SDA/SCL', bus: 'I2C', dir: 'inout', side: 'right' },
      { id: 'UART0', label: 'UART0_TX/RX', bus: 'UART', dir: 'inout', side: 'right' },
    ],
    related: [],
    docs: [
      { title: 'RPi 40-Pin Header Pinout & Power Spec', url: 'https://pinout.xyz/' },
    ],
    bom: [
      {
        ref: 'J1',
        mpn: 'PPTC202LFBN-RC',
        mfg: 'Sullins',
        desc: '2x20 Female 2.54mm Header',
        supplier: 'DigiKey',
        cost: 1.85,
      },
    ],
  },

  iso_i2c_mux: {
    id: 'iso_i2c_mux',
    name: 'Isolated I2C Mux (ISO1640 + TCA9548A)',
    version: '1.2.0',
    category: 'Isolated Interface',
    inRepoYaml: false,
    isolatedBarrier: true,
    defaultGround: 'GND_ISO',
    defaultI2cAddr: '0x70',
    validI2cAddrs: ['0x70', '0x71', '0x72', '0x73', '0x74', '0x75', '0x76', '0x77'],
    i2cStrapHint: 'Strapped via TCA9548A A2:A1:A0 pins (0x70–0x77)',
    description:
      '2.5kVrms galvanically isolated bidirectional I2C hot-swap isolator + 4-channel I2C multiplexer.',
    tags: ['i2c', 'mux', 'isolated', 'iso1640', 'tca9548a', 'galvanic'],
    ports: [
      {
        id: 'VCC1_IN',
        label: 'VCC1_3V3',
        bus: 'POWER',
        dir: 'in',
        side: 'left',
        voltage: 3.3,
        currentMa: 15,
        required: true,
        domainGroup: 'pri',
      },
      {
        id: 'GND1',
        label: 'GND1_PRI',
        bus: 'GND',
        dir: 'inout',
        side: 'left',
        required: true,
        domainGroup: 'pri',
      },
      {
        id: 'I2C_PRI',
        label: 'I2C_PRI_IN',
        bus: 'I2C',
        dir: 'in',
        side: 'left',
        required: true,
        domainGroup: 'pri',
      },
      {
        id: 'VCC2_ISO',
        label: 'VCC2_3V3_ISO',
        bus: 'POWER',
        dir: 'in',
        side: 'right',
        voltage: 3.3,
        currentMa: 35,
        required: true,
        domainGroup: 'sec',
      },
      {
        id: 'GND2_ISO_IN',
        label: 'GND2_ISO',
        bus: 'GND',
        dir: 'inout',
        side: 'right',
        required: true,
        domainGroup: 'sec',
      },
      {
        id: 'I2C_CH0_ISO',
        label: 'I2C_ISO_CH0',
        bus: 'I2C',
        dir: 'out',
        side: 'right',
        domainGroup: 'sec',
      },
      {
        id: 'I2C_CH1_ISO',
        label: 'I2C_ISO_CH1',
        bus: 'I2C',
        dir: 'out',
        side: 'right',
        domainGroup: 'sec',
      },
    ],
    related: ['tca9548a_i2c_mux'],
    docs: [
      { title: 'TI ISO1640 Bidirectional I2C Isolator Datasheet', url: 'https://www.ti.com/product/ISO1640' },
      { title: 'TI TCA9548A Low-Voltage 8-Ch I2C Switch', url: 'https://www.ti.com/product/TCA9548A' },
    ],
    bom: [
      {
        ref: 'U1',
        mpn: 'ISO1640BDR',
        mfg: 'Texas Instruments',
        desc: 'Galvanic I2C Isolator SOIC-8',
        supplier: 'DigiKey',
        cost: 2.95,
      },
      {
        ref: 'U2',
        mpn: 'TCA9548APWR',
        mfg: 'Texas Instruments',
        desc: 'I2C Multiplexer TSSOP-24',
        supplier: 'DigiKey',
        cost: 2.1,
      },
    ],
  },

  tca9548a_i2c_mux: {
    id: 'tca9548a_i2c_mux',
    name: 'Non-Isolated I2C Mux (TCA9548A)',
    version: '1.0.0',
    category: 'Interface / Mux',
    inRepoYaml: false,
    isolatedBarrier: false,
    defaultGround: 'GND_SYS',
    defaultI2cAddr: '0x70',
    validI2cAddrs: ['0x70', '0x71', '0x72', '0x73', '0x74', '0x75', '0x76', '0x77'],
    i2cStrapHint: 'Strapped via TCA9548A A2:A1:A0 pins (0x70–0x77)',
    description:
      'Non-isolated I2C switch for resolving slave address conflicts within a shared ground domain.',
    tags: ['i2c', 'mux', 'non-isolated', 'tca9548a'],
    ports: [
      { id: 'VCC1_IN', label: 'VCC_3V3', bus: 'POWER', dir: 'in', side: 'left', voltage: 3.3, currentMa: 20, required: true },
      { id: 'GND1', label: 'GND', bus: 'GND', dir: 'inout', side: 'left', required: true },
      { id: 'I2C_PRI', label: 'I2C_UPSTREAM', bus: 'I2C', dir: 'in', side: 'left', required: true },
      { id: 'I2C_CH0_ISO', label: 'I2C_CH0', bus: 'I2C', dir: 'out', side: 'right' },
      { id: 'I2C_CH1_ISO', label: 'I2C_CH1', bus: 'I2C', dir: 'out', side: 'right' },
    ],
    related: ['iso_i2c_mux'],
    docs: [
      { title: 'TI TCA9548A Datasheet', url: 'https://www.ti.com/product/TCA9548A' },
    ],
    bom: [
      {
        ref: 'U1',
        mpn: 'TCA9548APWR',
        mfg: 'Texas Instruments',
        desc: '8-Channel I2C Switch TSSOP-24',
        supplier: 'DigiKey',
        cost: 2.1,
      },
    ],
  },

  iso_dcdc_5v_3v3: {
    id: 'iso_dcdc_5v_3v3',
    name: 'Isolated DC-DC (5V → 3.3V 1W)',
    version: '1.0.0',
    category: 'Isolated Power',
    inRepoYaml: false,
    isolatedBarrier: true,
    defaultGround: 'GND_ISO',
    description:
      '3kVDC isolated DC-DC converter module + LDO post-regulator supplying clean 3.3V_ISO power.',
    tags: ['power', 'isolated', 'dc-dc', '5v', '3.3v', 'regulator'],
    ports: [
      {
        id: 'VIN_5V',
        label: 'VIN_5V_PRI',
        bus: 'POWER',
        dir: 'in',
        side: 'left',
        voltage: 5.0,
        currentMa: 260,
        required: true,
        domainGroup: 'pri',
      },
      {
        id: 'GND_PRI',
        label: 'GND_PRI',
        bus: 'GND',
        dir: 'inout',
        side: 'left',
        required: true,
        domainGroup: 'pri',
      },
      {
        id: 'VOUT_3V3_ISO',
        label: '3V3_ISO_OUT',
        bus: 'POWER',
        dir: 'out',
        side: 'right',
        voltage: 3.3,
        domainGroup: 'sec',
      },
      {
        id: 'GND_ISO_OUT',
        label: 'GND_ISO_OUT',
        bus: 'GND',
        dir: 'inout',
        side: 'right',
        domainGroup: 'sec',
      },
    ],
    related: [],
    docs: [
      { title: 'Murata NME0505SC / R1SX Isolated DC-DC Application Note', url: 'https://recom-power.com/' },
    ],
    bom: [
      {
        ref: 'PS1',
        mpn: 'R1SX-053.3-R',
        mfg: 'RECOM Power',
        desc: '1W 5V-to-3.3V 3kVDC Isolated DC/DC',
        supplier: 'Mouser',
        cost: 4.35,
      },
    ],
  },

  i2c_1wire_bridge: {
    id: 'i2c_1wire_bridge',
    name: 'DS2482-100 I2C-to-1-Wire Bridge',
    version: '1.0.2',
    category: 'Bus Bridge',
    inRepoYaml: true,
    isolatedBarrier: false,
    defaultGround: 'GND_SYS',
    defaultI2cAddr: '0x18',
    validI2cAddrs: ['0x18', '0x19', '0x1a', '0x1b'],
    i2cStrapHint: 'Strapped via DS2482-100 AD1:AD0 pins (0x18–0x1B)',
    description:
      'Active pull-up I2C to 1-Wire master bridge IC driving long DS18B20 sensor cables reliably.',
    tags: ['i2c', '1-wire', 'ds2482', 'bridge', 'temperature'],
    ports: [
      { id: 'VCC', label: 'VCC_3V3', bus: 'POWER', dir: 'in', side: 'left', voltage: 3.3, currentMa: 10, required: true },
      { id: 'GND', label: 'GND', bus: 'GND', dir: 'inout', side: 'left', required: true },
      { id: 'I2C_IN', label: 'I2C_SLAVE', bus: 'I2C', dir: 'in', side: 'left', required: true },
      { id: 'OW_OUT', label: '1W_MASTER', bus: '1-WIRE', dir: 'out', side: 'right' },
      { id: 'OW_VCC', label: '1W_3V3_DRV', bus: 'POWER', dir: 'out', side: 'right', voltage: 3.3 },
      { id: 'OW_GND', label: '1W_RTN', bus: 'GND', dir: 'inout', side: 'right' },
    ],
    related: ['bme280_sensor'],
    docs: [
      { title: 'Analog/Maxim DS2482-100 Datasheet', url: 'https://www.analog.com/en/products/ds2482-100.html' },
    ],
    bom: [
      {
        ref: 'U1',
        mpn: 'DS2482S-100+',
        mfg: 'Analog Devices',
        desc: 'Single-Channel 1-Wire Master SOIC-8',
        supplier: 'DigiKey',
        cost: 2.45,
      },
    ],
  },

  onewire_terminal: {
    id: 'onewire_terminal',
    name: '1-Wire Probe Terminal + ESD',
    version: '1.0.0',
    category: 'Field Connector',
    inRepoYaml: false,
    isolatedBarrier: false,
    defaultGround: 'GND_SYS',
    description:
      '3-pin 3.5mm screw terminal block with TVS ESD diode clamping for external DS18B20 temperature probes.',
    tags: ['1-wire', 'connector', 'terminal', 'ds18b20', 'esd'],
    ports: [
      { id: 'VDD_IN', label: 'VDD_PROBE', bus: 'POWER', dir: 'in', side: 'left', voltage: 3.3, currentMa: 5, required: true },
      { id: 'DQ_IN', label: '1W_DQ', bus: '1-WIRE', dir: 'in', side: 'left', required: true },
      { id: 'GND_IN', label: 'GND_PROBE', bus: 'GND', dir: 'inout', side: 'left', required: true },
    ],
    related: [],
    docs: [
      { title: 'DS18B20 Programmable Resolution 1-Wire Thermometer', url: 'https://www.analog.com/en/products/ds18b20.html' },
    ],
    bom: [
      {
        ref: 'J2',
        mpn: '1751251',
        mfg: 'Phoenix Contact',
        desc: '3-Pos 3.5mm Screw Terminal',
        supplier: 'DigiKey',
        cost: 1.35,
      },
    ],
  },

  bme280_sensor: {
    id: 'bme280_sensor',
    name: 'BME280 Env Sensor (I2C)',
    version: '1.0.0',
    category: 'Environmental Sensor',
    inRepoYaml: false,
    isolatedBarrier: false,
    defaultGround: 'GND_ISO',
    defaultI2cAddr: '0x76',
    validI2cAddrs: ['0x76', '0x77'],
    i2cStrapHint: '0x76 (SDO → GND) or 0x77 (SDO → VDDIO)',
    description:
      'Digital humidity, pressure, and temperature I2C sensor breakout block (0x76 / 0x77).',
    tags: ['i2c', 'sensor', 'bme280', 'pressure', 'humidity'],
    ports: [
      { id: 'VDD', label: 'VDD_3V3', bus: 'POWER', dir: 'in', side: 'left', voltage: 3.3, currentMa: 4, required: true },
      { id: 'GND', label: 'GND', bus: 'GND', dir: 'inout', side: 'left', required: true },
      { id: 'I2C', label: 'I2C_PORT', bus: 'I2C', dir: 'in', side: 'left', required: true },
    ],
    related: ['i2c_1wire_bridge'],
    docs: [
      { title: 'Bosch BME280 Datasheet', url: 'https://www.bosch-sensortec.com/products/environmental-sensors/humidity-sensors-bme280/' },
    ],
    bom: [
      {
        ref: 'U1',
        mpn: 'BME280',
        mfg: 'Bosch Sensortec',
        desc: 'Humidity/Pressure/Temp Sensor LGA-8',
        supplier: 'Mouser',
        cost: 3.6,
      },
    ],
  },

  ground_joint_bridge: {
    id: 'ground_joint_bridge',
    name: 'EMC Ground Tie / RC Bleed Block',
    version: '1.0.0',
    category: 'EMC / Ground Joint',
    inRepoYaml: false,
    isolatedBarrier: false,
    isGroundJointBlock: true,
    defaultGround: 'GND_FIELD',
    description:
      'Dedicated schematic net-tie / HV RC bleed / ferrite jumper block for controlled cross-domain ground bonding.',
    tags: ['ground', 'ferrite', 'joint', 'emc', 'net-tie', 'rc'],
    ports: [
      { id: 'GND_A', label: 'GND_DOMAIN_A', bus: 'GND', dir: 'inout', side: 'left', required: true },
      { id: 'GND_B', label: 'GND_DOMAIN_B', bus: 'GND', dir: 'inout', side: 'right', required: true },
    ],
    related: [],
    docs: [
      { title: 'Henry Ott — Partitioning & Isolated Ground Bleed Networks', url: 'https://www.ti.com/' },
    ],
    bom: [
      {
        ref: 'C_Y1',
        mpn: 'GA355DR7GF472KW01L',
        mfg: 'Murata',
        desc: '4.7nF 250VAC Y2 Safety Capacitor',
        supplier: 'DigiKey',
        cost: 0.75,
      },
    ],
  },
};

// ============================================================================
// 3. DEMO PRESET SHEETS
// ============================================================================

const PRESETS = {
  rpi_1wire_carrier: {
    sheetId: 'rpi_1wire_carrier',
    name: '1. RPi 1-Wire Carrier (Repo Sheet)',
    nodes: [
      { id: 'n_host', moduleId: 'rpi_40pin_host', variant: 'rpi_3b_plus', groundDomain: 'GND_SYS', x: 60, y: 120 },
      { id: 'n_bridge', moduleId: 'i2c_1wire_bridge', i2cAddr: '0x18', groundDomain: 'GND_SYS', x: 432, y: 120 },
      { id: 'n_term', moduleId: 'onewire_terminal', groundDomain: 'GND_SYS', x: 804, y: 132 },
    ],
    edges: [
      { id: 'e1', sourceNodeId: 'n_host', sourcePortId: 'P_3V3', targetNodeId: 'n_bridge', targetPortId: 'VCC', jointType: 'none' },
      { id: 'e2', sourceNodeId: 'n_host', sourcePortId: 'P_GND', targetNodeId: 'n_bridge', targetPortId: 'GND', jointType: 'none' },
      { id: 'e3', sourceNodeId: 'n_host', sourcePortId: 'I2C1', targetNodeId: 'n_bridge', targetPortId: 'I2C_IN', jointType: 'none' },
      { id: 'e4', sourceNodeId: 'n_bridge', sourcePortId: 'OW_VCC', targetNodeId: 'n_term', targetPortId: 'VDD_IN', jointType: 'none' },
      { id: 'e5', sourceNodeId: 'n_bridge', sourcePortId: 'OW_OUT', targetNodeId: 'n_term', targetPortId: 'DQ_IN', jointType: 'none' },
      { id: 'e6', sourceNodeId: 'n_bridge', sourcePortId: 'OW_GND', targetNodeId: 'n_term', targetPortId: 'GND_IN', jointType: 'none' },
    ],
  },

  isolated_bus_valid: {
    sheetId: 'isolated_sensor_bus',
    name: '2. Isolated Sensor Bus (Valid 2.5kV)',
    nodes: [
      { id: 'n_host', moduleId: 'rpi_40pin_host', variant: 'rpi_3b_plus', groundDomain: 'GND_SYS', x: 48, y: 144 },
      { id: 'n_dcdc', moduleId: 'iso_dcdc_5v_3v3', groundDomain: 'GND_ISO', x: 432, y: 48 },
      {
        id: 'n_isomux',
        moduleId: 'iso_i2c_mux',
        i2cAddr: '0x70',
        groundDomain: 'GND_ISO',
        portSides: { VCC2_ISO: 'left', GND2_ISO_IN: 'left' },
        x: 432,
        y: 264,
      },
      { id: 'n_bme', moduleId: 'bme280_sensor', i2cAddr: '0x76', groundDomain: 'GND_ISO', x: 828, y: 192 },
    ],
    edges: [
      { id: 'e_p5', sourceNodeId: 'n_host', sourcePortId: 'P_5V', targetNodeId: 'n_dcdc', targetPortId: 'VIN_5V', jointType: 'none' },
      { id: 'e_g1', sourceNodeId: 'n_host', sourcePortId: 'P_GND', targetNodeId: 'n_dcdc', targetPortId: 'GND_PRI', jointType: 'none' },
      { id: 'e_p3', sourceNodeId: 'n_host', sourcePortId: 'P_3V3', targetNodeId: 'n_isomux', targetPortId: 'VCC1_IN', jointType: 'none' },
      { id: 'e_g2', sourceNodeId: 'n_host', sourcePortId: 'P_GND', targetNodeId: 'n_isomux', targetPortId: 'GND1', jointType: 'none' },
      { id: 'e_i2c_pri', sourceNodeId: 'n_host', sourcePortId: 'I2C1', targetNodeId: 'n_isomux', targetPortId: 'I2C_PRI', jointType: 'none' },
      { id: 'e_iso_v', sourceNodeId: 'n_dcdc', sourcePortId: 'VOUT_3V3_ISO', targetNodeId: 'n_isomux', targetPortId: 'VCC2_ISO', jointType: 'none' },
      { id: 'e_iso_g', sourceNodeId: 'n_dcdc', sourcePortId: 'GND_ISO_OUT', targetNodeId: 'n_isomux', targetPortId: 'GND2_ISO_IN', jointType: 'none' },
      { id: 'e_bme_v', sourceNodeId: 'n_dcdc', sourcePortId: 'VOUT_3V3_ISO', targetNodeId: 'n_bme', targetPortId: 'VDD', jointType: 'none' },
      { id: 'e_bme_g', sourceNodeId: 'n_dcdc', sourcePortId: 'GND_ISO_OUT', targetNodeId: 'n_bme', targetPortId: 'GND', jointType: 'none' },
      { id: 'e_bme_i2c', sourceNodeId: 'n_isomux', sourcePortId: 'I2C_CH0_ISO', targetNodeId: 'n_bme', targetPortId: 'I2C', jointType: 'none' },
    ],
  },

  isolation_breach_demo: {
    sheetId: 'isolation_breach_test',
    name: '3. Isolation Breach Demo (GND Short Error)',
    nodes: [
      { id: 'n_host', moduleId: 'rpi_40pin_host', variant: 'rpi_3b_plus', groundDomain: 'GND_SYS', x: 48, y: 144 },
      { id: 'n_dcdc', moduleId: 'iso_dcdc_5v_3v3', groundDomain: 'GND_ISO', x: 432, y: 48 },
      {
        id: 'n_isomux',
        moduleId: 'iso_i2c_mux',
        i2cAddr: '0x70',
        groundDomain: 'GND_ISO',
        portSides: { VCC2_ISO: 'left', GND2_ISO_IN: 'left' },
        x: 432,
        y: 264,
      },
      { id: 'n_bme', moduleId: 'bme280_sensor', i2cAddr: '0x76', groundDomain: 'GND_ISO', x: 828, y: 192 },
    ],
    edges: [
      { id: 'e_p5', sourceNodeId: 'n_host', sourcePortId: 'P_5V', targetNodeId: 'n_dcdc', targetPortId: 'VIN_5V', jointType: 'none' },
      { id: 'e_g1', sourceNodeId: 'n_host', sourcePortId: 'P_GND', targetNodeId: 'n_dcdc', targetPortId: 'GND_PRI', jointType: 'none' },
      { id: 'e_p3', sourceNodeId: 'n_host', sourcePortId: 'P_3V3', targetNodeId: 'n_isomux', targetPortId: 'VCC1_IN', jointType: 'none' },
      { id: 'e_g2', sourceNodeId: 'n_host', sourcePortId: 'P_GND', targetNodeId: 'n_isomux', targetPortId: 'GND1', jointType: 'none' },
      { id: 'e_i2c_pri', sourceNodeId: 'n_host', sourcePortId: 'I2C1', targetNodeId: 'n_isomux', targetPortId: 'I2C_PRI', jointType: 'none' },
      { id: 'e_iso_v', sourceNodeId: 'n_dcdc', sourcePortId: 'VOUT_3V3_ISO', targetNodeId: 'n_isomux', targetPortId: 'VCC2_ISO', jointType: 'none' },
      { id: 'e_iso_g', sourceNodeId: 'n_dcdc', sourcePortId: 'GND_ISO_OUT', targetNodeId: 'n_isomux', targetPortId: 'GND2_ISO_IN', jointType: 'none' },
      { id: 'e_bme_v', sourceNodeId: 'n_dcdc', sourcePortId: 'VOUT_3V3_ISO', targetNodeId: 'n_bme', targetPortId: 'VDD', jointType: 'none' },
      // Accidental direct connection from Primary Host GND to Isolated Sensor GND!
      { id: 'e_breach_gnd', sourceNodeId: 'n_host', sourcePortId: 'P_GND', targetNodeId: 'n_bme', targetPortId: 'GND', jointType: 'none' },
      { id: 'e_bme_i2c', sourceNodeId: 'n_isomux', sourcePortId: 'I2C_CH0_ISO', targetNodeId: 'n_bme', targetPortId: 'I2C', jointType: 'none' },
    ],
  },

  ground_joint_demo: {
    sheetId: 'intentional_ground_joint',
    name: '4. Intentional Ground Joint (EMC Bleed Advisory)',
    nodes: [
      { id: 'n_host', moduleId: 'rpi_40pin_host', variant: 'rpi_3b_plus', groundDomain: 'GND_SYS', x: 48, y: 144 },
      { id: 'n_dcdc', moduleId: 'iso_dcdc_5v_3v3', groundDomain: 'GND_ISO', x: 432, y: 48 },
      {
        id: 'n_isomux',
        moduleId: 'iso_i2c_mux',
        i2cAddr: '0x70',
        groundDomain: 'GND_ISO',
        portSides: { VCC2_ISO: 'left', GND2_ISO_IN: 'left' },
        x: 432,
        y: 264,
      },
      { id: 'n_bme', moduleId: 'bme280_sensor', i2cAddr: '0x76', groundDomain: 'GND_ISO', x: 828, y: 192 },
    ],
    edges: [
      { id: 'e_p5', sourceNodeId: 'n_host', sourcePortId: 'P_5V', targetNodeId: 'n_dcdc', targetPortId: 'VIN_5V', jointType: 'none' },
      { id: 'e_g1', sourceNodeId: 'n_host', sourcePortId: 'P_GND', targetNodeId: 'n_dcdc', targetPortId: 'GND_PRI', jointType: 'none' },
      { id: 'e_p3', sourceNodeId: 'n_host', sourcePortId: 'P_3V3', targetNodeId: 'n_isomux', targetPortId: 'VCC1_IN', jointType: 'none' },
      { id: 'e_g2', sourceNodeId: 'n_host', sourcePortId: 'P_GND', targetNodeId: 'n_isomux', targetPortId: 'GND1', jointType: 'none' },
      { id: 'e_i2c_pri', sourceNodeId: 'n_host', sourcePortId: 'I2C1', targetNodeId: 'n_isomux', targetPortId: 'I2C_PRI', jointType: 'none' },
      { id: 'e_iso_v', sourceNodeId: 'n_dcdc', sourcePortId: 'VOUT_3V3_ISO', targetNodeId: 'n_isomux', targetPortId: 'VCC2_ISO', jointType: 'none' },
      { id: 'e_iso_g', sourceNodeId: 'n_dcdc', sourcePortId: 'GND_ISO_OUT', targetNodeId: 'n_isomux', targetPortId: 'GND2_ISO_IN', jointType: 'none' },
      { id: 'e_bme_v', sourceNodeId: 'n_dcdc', sourcePortId: 'VOUT_3V3_ISO', targetNodeId: 'n_bme', targetPortId: 'VDD', jointType: 'none' },
      { id: 'e_bme_g', sourceNodeId: 'n_dcdc', sourcePortId: 'GND_ISO_OUT', targetNodeId: 'n_bme', targetPortId: 'GND', jointType: 'none' },
      { id: 'e_bme_i2c', sourceNodeId: 'n_isomux', sourcePortId: 'I2C_CH0_ISO', targetNodeId: 'n_bme', targetPortId: 'I2C', jointType: 'none' },
      // Controlled HV RC Bleed tie across GND_SYS and GND_ISO
      { id: 'e_rc_bleed', sourceNodeId: 'n_host', sourcePortId: 'P_GND', targetNodeId: 'n_bme', targetPortId: 'GND', jointType: 'rc_snubber' },
    ],
  },
};

// ============================================================================
// 4. PORT HELPERS & LIVE ELECTRICAL / GALVANIC ISOLATION ERC ENGINE
// ============================================================================

function getEffectivePortSide(node, port) {
  if (node?.portSides && node.portSides[port.id]) {
    return node.portSides[port.id];
  }
  return port?.side || 'right';
}

function getOrderedPortsForNode(node, mod) {
  if (!mod?.ports) return [];
  if (!Array.isArray(node?.portOrder) || node.portOrder.length === 0) {
    return mod.ports;
  }
  const portMap = new Map(mod.ports.map((p) => [p.id, p]));
  const ordered = [];
  const seen = new Set();
  node.portOrder.forEach((pid) => {
    if (portMap.has(pid) && !seen.has(pid)) {
      ordered.push(portMap.get(pid));
      seen.add(pid);
    }
  });
  mod.ports.forEach((p) => {
    if (!seen.has(p.id)) ordered.push(p);
  });
  return ordered;
}

function runErcEngine(nodes, edges) {
  const errors = [];
  const nodeStatus = {};
  const isolationBarriers = [];
  const intentionalJoints = [];
  const breachEdgeIds = new Set();
  const advisoryEdgeIds = new Set();

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  nodes.forEach((n) => {
    nodeStatus[n.id] = 'ok';
  });

  const markNodeError = (nid) => {
    if (nid) nodeStatus[nid] = 'error';
  };
  const markNodeWarn = (nid) => {
    if (nid && nodeStatus[nid] !== 'error') nodeStatus[nid] = 'warn';
  };

  // 1. Track connected ports & check wire-level protocol/voltage compatibility
  const connectedPorts = new Set();
  edges.forEach((ed) => {
    connectedPorts.add(`${ed.sourceNodeId}:${ed.sourcePortId}`);
    connectedPorts.add(`${ed.targetNodeId}:${ed.targetPortId}`);

    const srcNode = nodeMap.get(ed.sourceNodeId);
    const tgtNode = nodeMap.get(ed.targetNodeId);
    if (!srcNode || !tgtNode) return;

    const srcMod = MODULE_LIBRARY[srcNode.moduleId];
    const tgtMod = MODULE_LIBRARY[tgtNode.moduleId];
    const srcPort = srcMod?.ports.find((p) => p.id === ed.sourcePortId);
    const tgtPort = tgtMod?.ports.find((p) => p.id === ed.targetPortId);
    if (!srcPort || !tgtPort) return;

    if (srcPort.bus !== tgtPort.bus) {
      errors.push({
        id: `bus_mismatch_${ed.id}`,
        edgeId: ed.id,
        title: `Bus Protocol Mismatch (${srcPort.bus} → ${tgtPort.bus})`,
        detail: `${srcNode.id}.${srcPort.label} (${srcPort.bus}) cannot drive ${tgtNode.id}.${tgtPort.label} (${tgtPort.bus}).`,
      });
      breachEdgeIds.add(ed.id);
      markNodeError(srcNode.id);
      markNodeError(tgtNode.id);
    } else if (
      srcPort.bus === 'POWER' &&
      srcPort.voltage &&
      tgtPort.voltage &&
      Math.abs(srcPort.voltage - tgtPort.voltage) > 0.25
    ) {
      errors.push({
        id: `volt_mismatch_${ed.id}`,
        edgeId: ed.id,
        title: `Voltage Rail Mismatch (${srcPort.voltage}V → ${tgtPort.voltage}V)`,
        detail: `${srcNode.id}.${srcPort.label} outputs ${srcPort.voltage}V into ${tgtNode.id}.${tgtPort.label} (${tgtPort.voltage}V nominal).`,
      });
      breachEdgeIds.add(ed.id);
      markNodeError(srcNode.id);
      markNodeError(tgtNode.id);
    }

    // Record intentional cross-domain ground / EMC joints
    const jointKey = ed.jointType && ed.jointType !== 'none' ? ed.jointType : null;
    if (jointKey && JOINT_TYPES[jointKey]) {
      advisoryEdgeIds.add(ed.id);
      markNodeWarn(srcNode.id);
      markNodeWarn(tgtNode.id);
      intentionalJoints.push({
        edgeId: ed.id,
        label: JOINT_TYPES[jointKey].label,
        rating: JOINT_TYPES[jointKey].rating,
        domains: `${srcNode.id} (${srcNode.groundDomain || 'GND_SYS'}) ↔ ${tgtNode.id} (${tgtNode.groundDomain || 'GND_SYS'})`,
      });
    }
  });

  // 2. Check required inputs on every block
  nodes.forEach((node) => {
    const mod = MODULE_LIBRARY[node.moduleId];
    if (!mod) return;
    mod.ports.forEach((p) => {
      if (p.required && !connectedPorts.has(`${node.id}:${p.id}`)) {
        errors.push({
          id: `unconnected_${node.id}_${p.id}`,
          nodeId: node.id,
          title: `Missing Required Pin: ${node.id}.${p.label}`,
          detail: `${mod.name} requires ${p.label} (${p.bus}) to be wired.`,
        });
        markNodeError(node.id);
      }
    });

    if (node.i2cAddr && Array.isArray(mod.validI2cAddrs) && mod.validI2cAddrs.length > 0) {
      const normAddr = node.i2cAddr.toLowerCase();
      const allowed = mod.validI2cAddrs.map((a) => a.toLowerCase());
      if (!allowed.includes(normAddr)) {
        errors.push({
          id: `invalid_i2c_addr_${node.id}`,
          nodeId: node.id,
          title: `Out-of-Range I2C Address on ${node.id} (${node.i2cAddr})`,
          detail: `${mod.name} only supports hardware-strapped addresses: ${mod.validI2cAddrs.join(', ')}.`,
        });
        markNodeError(node.id);
      }
    }
  });

  // 3. Check 3.3V Host Current Budget
  nodes
    .filter((n) => n.moduleId === 'rpi_40pin_host')
    .forEach((host) => {
      const hv = HOST_VARIANTS[host.variant || 'rpi_3b_plus'] || HOST_VARIANTS.rpi_3b_plus;
      let loadMa = 0;
      edges.forEach((ed) => {
        if (ed.sourceNodeId === host.id && ed.sourcePortId === 'P_3V3') {
          const tgt = nodeMap.get(ed.targetNodeId);
          const tp = MODULE_LIBRARY[tgt?.moduleId]?.ports.find((p) => p.id === ed.targetPortId);
          loadMa += tp?.currentMa || 0;
        }
      });
      if (loadMa > hv.max3v3Ma) {
        errors.push({
          id: `curr_budget_${host.id}`,
          nodeId: host.id,
          title: `3.3V Rail Current Budget Exceeded (${loadMa}mA > ${hv.max3v3Ma}mA)`,
          detail: `${hv.name} allows ${hv.max3v3Ma}mA max on 3V3_SYS.`,
        });
        markNodeError(host.id);
      }
    });

  // 4. Check Duplicate I2C Slave Addresses on Shared I2C Segments
  const i2cAdj = new Map();
  const addI2cLink = (a, b) => {
    if (!i2cAdj.has(a)) i2cAdj.set(a, []);
    if (!i2cAdj.has(b)) i2cAdj.set(b, []);
    i2cAdj.get(a).push(b);
    i2cAdj.get(b).push(a);
  };

  edges.forEach((ed) => {
    const srcNode = nodeMap.get(ed.sourceNodeId);
    const tgtNode = nodeMap.get(ed.targetNodeId);
    const sp = MODULE_LIBRARY[srcNode?.moduleId]?.ports.find((p) => p.id === ed.sourcePortId);
    const tp = MODULE_LIBRARY[tgtNode?.moduleId]?.ports.find((p) => p.id === ed.targetPortId);
    if (sp?.bus === 'I2C' && tp?.bus === 'I2C') {
      addI2cLink(`${ed.sourceNodeId}:${ed.sourcePortId}`, `${ed.targetNodeId}:${ed.targetPortId}`);
    }
  });

  const visitedI2c = new Set();
  i2cAdj.forEach((_, startKey) => {
    if (visitedI2c.has(startKey)) return;
    const queue = [startKey];
    visitedI2c.add(startKey);
    const segNodes = new Set();
    while (queue.length > 0) {
      const curr = queue.shift();
      const [nid] = curr.split(':');
      segNodes.add(nid);
      (i2cAdj.get(curr) || []).forEach((nxt) => {
        if (!visitedI2c.has(nxt)) {
          visitedI2c.add(nxt);
          queue.push(nxt);
        }
      });
    }

    const addrOwners = new Map();
    segNodes.forEach((nid) => {
      const n = nodeMap.get(nid);
      if (!n?.i2cAddr) return;
      const norm = n.i2cAddr.toLowerCase();
      if (addrOwners.has(norm)) {
        const otherId = addrOwners.get(norm);
        errors.push({
          id: `i2c_collision_${otherId}_${nid}_${norm}`,
          nodeId: nid,
          title: `I2C Address Collision (${n.i2cAddr})`,
          detail: `Both ${otherId} and ${nid} share slave address ${n.i2cAddr} on the same I2C bus segment.`,
        });
        markNodeError(otherId);
        markNodeError(nid);
      } else {
        addrOwners.set(norm, nid);
      }
    });
  });

  // 5. Galvanic Isolation Domain Graph (Union-Find + BFS Breach Path Highlighting)
  // Every non-isolated block merges all of its ports into one galvanic group.
  // Isolated blocks partition their ports into 'pri' and 'sec' galvanic groups that MUST NOT short!
  const galvAdj = new Map();
  const linkGalv = (a, b, edgeId = null) => {
    if (!galvAdj.has(a)) galvAdj.set(a, []);
    if (!galvAdj.has(b)) galvAdj.set(b, []);
    galvAdj.get(a).push({ to: b, edgeId });
    galvAdj.get(b).push({ to: a, edgeId });
  };

  nodes.forEach((node) => {
    const mod = MODULE_LIBRARY[node.moduleId];
    if (!mod || mod.isGroundJointBlock) return;
    if (mod.isolatedBarrier) {
      const priPorts = mod.ports.filter((p) => p.domainGroup !== 'sec');
      const secPorts = mod.ports.filter((p) => p.domainGroup === 'sec');
      for (let i = 1; i < priPorts.length; i++) {
        linkGalv(`${node.id}:${priPorts[0].id}`, `${node.id}:${priPorts[i].id}`, null);
      }
      for (let i = 1; i < secPorts.length; i++) {
        linkGalv(`${node.id}:${secPorts[0].id}`, `${node.id}:${secPorts[i].id}`, null);
      }
    } else {
      for (let i = 1; i < mod.ports.length; i++) {
        linkGalv(`${node.id}:${mod.ports[0].id}`, `${node.id}:${mod.ports[i].id}`, null);
      }
    }
  });

  // Add solid copper wires (exclude explicit EMC / RC / Ferrite ground joints)
  edges.forEach((ed) => {
    if (ed.jointType && ed.jointType !== 'none') return;
    const srcNode = nodeMap.get(ed.sourceNodeId);
    const tgtNode = nodeMap.get(ed.targetNodeId);
    if (
      MODULE_LIBRARY[srcNode?.moduleId]?.isGroundJointBlock ||
      MODULE_LIBRARY[tgtNode?.moduleId]?.isGroundJointBlock
    ) {
      return;
    }
    linkGalv(
      `${ed.sourceNodeId}:${ed.sourcePortId}`,
      `${ed.targetNodeId}:${ed.targetPortId}`,
      ed.id
    );
  });

  // For each isolated barrier block, verify there is NO conductive path between pri and sec
  nodes.forEach((node) => {
    const mod = MODULE_LIBRARY[node.moduleId];
    if (!mod?.isolatedBarrier) return;

    const priAnchorPort = mod.ports.find((p) => p.domainGroup !== 'sec');
    const secAnchorPort = mod.ports.find((p) => p.domainGroup === 'sec');
    if (!priAnchorPort || !secAnchorPort) return;

    const startKey = `${node.id}:${priAnchorPort.id}`;
    const goalKey = `${node.id}:${secAnchorPort.id}`;

    // BFS to detect and trace any galvanic short across the isolation barrier
    const queue = [startKey];
    const parentMap = new Map([[startKey, null]]);
    let breached = false;

    while (queue.length > 0) {
      const curr = queue.shift();
      if (curr === goalKey) {
        breached = true;
        break;
      }
      for (const step of galvAdj.get(curr) || []) {
        if (!parentMap.has(step.to)) {
          parentMap.set(step.to, { prev: curr, edgeId: step.edgeId });
          queue.push(step.to);
        }
      }
    }

    isolationBarriers.push({
      nodeId: node.id,
      name: mod.name,
      intact: !breached,
    });

    if (breached) {
      markNodeError(node.id);
      const pathEdges = [];
      let cur = goalKey;
      while (cur && parentMap.get(cur)) {
        const info = parentMap.get(cur);
        if (info.edgeId) {
          breachEdgeIds.add(info.edgeId);
          pathEdges.push(info.edgeId);
        }
        const [nid] = cur.split(':');
        markNodeError(nid);
        cur = info.prev;
      }
      errors.push({
        id: `iso_breach_${node.id}`,
        nodeId: node.id,
        edgeId: pathEdges[0] || null,
        title: `Galvanic Isolation Barrier Breached (${node.id})`,
        detail: `Primary Side 1 and Isolated Side 2 of ${mod.name} are shorted externally via copper net (${pathEdges.join(' → ') || 'direct short'}). Remove the cross-barrier wire or convert it to an Intentional EMC/RC Joint.`,
      });
    }
  });

  return {
    errors,
    nodeStatus,
    isolationBarriers,
    intentionalJoints,
    breachEdgeIds,
    advisoryEdgeIds,
  };
}

// ============================================================================
// 5. MINIMUM-BEND SCHEMATIC CHANNEL ROUTER (CLEAN 90° CROSSINGS & JUNCTIONS)
// ============================================================================

function pushMinHeap(heap, item) {
  heap.push(item);
  let idx = heap.length - 1;
  while (idx > 0) {
    const p = (idx - 1) >> 1;
    if (heap[p].f <= heap[idx].f) break;
    const tmp = heap[p];
    heap[p] = heap[idx];
    heap[idx] = tmp;
    idx = p;
  }
}

function popMinHeap(heap) {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length > 0) {
    heap[0] = last;
    let idx = 0;
    const n = heap.length;
    while (true) {
      let smallest = idx;
      const l = idx * 2 + 1;
      const r = idx * 2 + 2;
      if (l < n && heap[l].f < heap[smallest].f) smallest = l;
      if (r < n && heap[r].f < heap[smallest].f) smallest = r;
      if (smallest === idx) break;
      const tmp = heap[idx];
      heap[idx] = heap[smallest];
      heap[smallest] = tmp;
      idx = smallest;
    }
  }
  return top;
}

function simplifyOrthogonalPoints(pts) {
  const simplified = [];
  for (const pt of pts) {
    if (simplified.length === 0) {
      simplified.push(pt);
      continue;
    }
    const last = simplified[simplified.length - 1];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) < 0.6) continue;
    if (simplified.length >= 2) {
      const prev = simplified[simplified.length - 2];
      const sameX = Math.abs(prev.x - last.x) < 0.6 && Math.abs(last.x - pt.x) < 0.6;
      const sameY = Math.abs(prev.y - last.y) < 0.6 && Math.abs(last.y - pt.y) < 0.6;
      if (sameX || sameY) {
        simplified[simplified.length - 1] = pt;
        continue;
      }
    }
    simplified.push(pt);
  }
  return simplified;
}

function pointToHorizSegDist(px, py, sy, sxa, sxb) {
  const dx = px < sxa ? sxa - px : px > sxb ? px - sxb : 0;
  const dy = Math.abs(py - sy);
  return Math.hypot(dx, dy);
}

function pointToVertSegDist(px, py, sx, sya, syb) {
  const dx = Math.abs(px - sx);
  const dy = py < sya ? sya - py : py > syb ? py - syb : 0;
  return Math.hypot(dx, dy);
}

function buildSortedChannelAxis(exactCoords, candidateCoords) {
  const kept = [];
  for (const v of exactCoords) {
    if (!Number.isFinite(v)) continue;
    if (!kept.some((k) => Math.abs(k - v) < 0.4)) {
      kept.push(v);
    }
  }
  for (const v of candidateCoords) {
    if (!Number.isFinite(v)) continue;
    if (!kept.some((k) => Math.abs(k - v) < 2.5)) {
      kept.push(v);
    }
  }
  kept.sort((a, b) => a - b);
  return kept;
}

function findCoordIndex(arr, target) {
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < arr.length; i++) {
    const d = Math.abs(arr[i] - target);
    if (d < bestDiff) {
      bestDiff = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Minimum-bend Hanan/channel schematic router:
 *  - Keeps exact port Y coordinates so pins never get stair-step micro-jogs.
 *  - Heavily penalizes bends (+950/bend) so 2-bend (H-V-H / C-loop) and 4-bend routes always beat zig-zags.
 *  - Separates parallel wires of different nets onto crisp 14px schematic lanes.
 *  - Forbids bends near crossings so intersecting wires always cross straight at 90° right angles.
 *  - Allows same-net branches to share trunks cleanly and emits schematic T-junction dots.
 */
function routeAllVisibleEdges(visibleEdges, nodes, nodeSizes, portPositions, routingMode) {
  const routedMap = new Map();
  const junctionDots = [];
  if (visibleEdges.length === 0) return { routedMap, junctionDots };

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const LANE = 14;
  const pad = 12;

  const obstacles = nodes.map((n) => {
    const sz = nodeSizes[n.id] || { width: 276, height: 195 };
    return {
      id: n.id,
      minX: n.x - pad,
      minY: n.y - pad,
      maxX: n.x + sz.width + pad,
      maxY: n.y + sz.height + pad,
    };
  });

  // Group electrically identical wires into nets so branches from the same pin share a trunk cleanly
  const parentNet = new Map();
  const findNet = (k) => {
    if (!parentNet.has(k)) parentNet.set(k, k);
    let cur = k;
    while (parentNet.get(cur) !== cur) cur = parentNet.get(cur);
    parentNet.set(k, cur);
    return cur;
  };
  const unionNet = (a, b) => {
    const ra = findNet(a);
    const rb = findNet(b);
    if (ra !== rb) parentNet.set(ra, rb);
  };

  visibleEdges.forEach((ed) => {
    const sKey = `${ed.sourceNodeId}:${ed.sourcePortId}`;
    const tKey = `${ed.targetNodeId}:${ed.targetPortId}`;
    const srcNode = nodeMap.get(ed.sourceNodeId);
    const tgtNode = nodeMap.get(ed.targetNodeId);
    const isJoint =
      (ed.jointType && ed.jointType !== 'none') ||
      MODULE_LIBRARY[srcNode?.moduleId]?.isGroundJointBlock ||
      MODULE_LIBRARY[tgtNode?.moduleId]?.isGroundJointBlock;
    if (!isJoint) {
      unionNet(sKey, tKey);
    }
  });

  const edgeNetMap = new Map();
  const netColorMap = new Map();
  visibleEdges.forEach((ed) => {
    const srcNode = nodeMap.get(ed.sourceNodeId);
    const tgtNode = nodeMap.get(ed.targetNodeId);
    const srcPort = MODULE_LIBRARY[srcNode?.moduleId]?.ports.find((p) => p.id === ed.sourcePortId);
    const isJoint =
      (ed.jointType && ed.jointType !== 'none') ||
      MODULE_LIBRARY[srcNode?.moduleId]?.isGroundJointBlock ||
      MODULE_LIBRARY[tgtNode?.moduleId]?.isGroundJointBlock;
    const netId = isJoint
      ? `joint_${ed.id}`
      : findNet(`${ed.sourceNodeId}:${ed.sourcePortId}`);
    edgeNetMap.set(ed.id, netId);
    if (!netColorMap.has(netId)) {
      netColorMap.set(netId, (BUS_STYLES[srcPort?.bus] || BUS_STYLES.I2C).stroke);
    }
  });

  const pointInsideAnyObstacle = (px, py) => {
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      if (px > ob.minX + 0.5 && px < ob.maxX - 0.5 && py > ob.minY + 0.5 && py < ob.maxY - 0.5) {
        return true;
      }
    }
    return false;
  };

  const segmentHitsObstacle = (x1, y1, x2, y2, ignoreObIds) => {
    if (Math.abs(y1 - y2) < 0.5) {
      const y = y1;
      const xa = Math.min(x1, x2);
      const xb = Math.max(x1, x2);
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        if (ignoreObIds && ignoreObIds.has(ob.id)) continue;
        if (y > ob.minY + 0.5 && y < ob.maxY - 0.5 && xb > ob.minX + 0.5 && xa < ob.maxX - 0.5) {
          return true;
        }
      }
    } else {
      const x = x1;
      const ya = Math.min(y1, y2);
      const yb = Math.max(y1, y2);
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        if (ignoreObIds && ignoreObIds.has(ob.id)) continue;
        if (x > ob.minX + 0.5 && x < ob.maxX - 0.5 && yb > ob.minY + 0.5 && ya < ob.maxY - 0.5) {
          return true;
        }
      }
    }
    return false;
  };

  // Already-routed full simplified segments: { netId, horiz, c, a, b }
  const placedSegments = [];
  const recordPlacedPolyline = (netId, pts) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = pts[i];
      const p2 = pts[i + 1];
      if (Math.abs(p1.y - p2.y) < 0.6) {
        placedSegments.push({
          netId,
          horiz: true,
          c: p1.y,
          a: Math.min(p1.x, p2.x),
          b: Math.max(p1.x, p2.x),
        });
      } else if (Math.abs(p1.x - p2.x) < 0.6) {
        placedSegments.push({
          netId,
          horiz: false,
          c: p1.x,
          a: Math.min(p1.y, p2.y),
          b: Math.max(p1.y, p2.y),
        });
      }
    }
  };

  // Route shorter connections first, breaking ties top-to-bottom for orderly bus fanout
  const orderedEdges = [...visibleEdges].sort((a, b) => {
    const sa = portPositions[`${a.sourceNodeId}:${a.sourcePortId}`];
    const ta = portPositions[`${a.targetNodeId}:${a.targetPortId}`];
    const sb = portPositions[`${b.sourceNodeId}:${b.sourcePortId}`];
    const tb = portPositions[`${b.targetNodeId}:${b.targetPortId}`];
    if (!sa || !ta || !sb || !tb) return 0;
    const da = Math.abs(ta.x - sa.x) + Math.abs(ta.y - sa.y);
    const db = Math.abs(tb.x - sb.x) + Math.abs(tb.y - sb.y);
    if (Math.abs(da - db) > 18) return da - db;
    return sa.y - sb.y;
  });

  // Directions: 0 = East (+x), 1 = West (-x), 2 = South (+y), 3 = North (-y)
  const dirStep = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const oppositeDir = [1, 0, 3, 2];

  orderedEdges.forEach((ed, idx) => {
    const srcPos = portPositions[`${ed.sourceNodeId}:${ed.sourcePortId}`];
    const tgtPos = portPositions[`${ed.targetNodeId}:${ed.targetPortId}`];
    if (!srcPos || !tgtPos) return;

    const myNetId = edgeNetMap.get(ed.id);
    const srcNode = nodeMap.get(ed.sourceNodeId);
    const tgtNode = nodeMap.get(ed.targetNodeId);
    const srcPort = MODULE_LIBRARY[srcNode?.moduleId]?.ports.find((p) => p.id === ed.sourcePortId);
    const tgtPort = MODULE_LIBRARY[tgtNode?.moduleId]?.ports.find((p) => p.id === ed.targetPortId);

    const srcSide = srcPort ? getEffectivePortSide(srcNode, srcPort) : 'right';
    const tgtSide = tgtPort ? getEffectivePortSide(tgtNode, tgtPort) : 'left';

    const srcDirSign = srcSide === 'right' ? 1 : -1;
    const tgtDirSign = tgtSide === 'right' ? 1 : -1;

    // Pick clean horizontal pin lead-outs right outside the 12px obstacle pad
    let startX = srcPos.x + srcDirSign * 18;
    if (pointInsideAnyObstacle(startX, srcPos.y)) startX = srcPos.x + srcDirSign * 13;

    let endX = tgtPos.x + tgtDirSign * 18;
    if (pointInsideAnyObstacle(endX, tgtPos.y)) endX = tgtPos.x + tgtDirSign * 13;

    const midX = Math.round((startX + endX) / 2);
    const midY = Math.round((srcPos.y + tgtPos.y) / 2);

    // Simple mode fallback (still clean 2-bend / 4-bend with lane spacing & zero pin micro-jogs)
    const buildSimpleFallback = () => {
      const laneOffset = ((idx % 7) - 3) * LANE;
      if (srcSide === 'right' && tgtSide === 'left' && startX <= endX) {
        const vx = Math.max(startX, Math.min(endX, midX + laneOffset));
        return simplifyOrthogonalPoints([
          { x: srcPos.x, y: srcPos.y },
          { x: vx, y: srcPos.y },
          { x: vx, y: tgtPos.y },
          { x: tgtPos.x, y: tgtPos.y },
        ]);
      }
      if (srcSide === tgtSide) {
        const outerX =
          srcSide === 'right'
            ? Math.max(startX, endX) + (idx % 5) * LANE
            : Math.min(startX, endX) - (idx % 5) * LANE;
        return simplifyOrthogonalPoints([
          { x: srcPos.x, y: srcPos.y },
          { x: outerX, y: srcPos.y },
          { x: outerX, y: tgtPos.y },
          { x: tgtPos.x, y: tgtPos.y },
        ]);
      }
      const vy = midY + laneOffset;
      return simplifyOrthogonalPoints([
        { x: srcPos.x, y: srcPos.y },
        { x: startX, y: srcPos.y },
        { x: startX, y: vy },
        { x: endX, y: vy },
        { x: endX, y: tgtPos.y },
        { x: tgtPos.x, y: tgtPos.y },
      ]);
    };

    if (routingMode !== 'smart') {
      const pts = buildSimpleFallback();
      routedMap.set(ed.id, pts);
      recordPlacedPolyline(myNetId, pts);
      return;
    }

    // Build exact + candidate schematic channel grid
    const exactXs = [startX, endX];
    const exactYs = [srcPos.y, tgtPos.y];
    placedSegments.forEach((ps) => {
      if (ps.netId === myNetId) {
        if (ps.horiz) exactYs.push(ps.c);
        else exactXs.push(ps.c);
      }
    });

    const candXs = [];
    const candYs = [];
    for (let k = -6; k <= 6; k++) {
      candXs.push(midX + k * LANE);
    }
    for (let k = -5; k <= 5; k++) {
      candYs.push(midY + k * LANE);
    }
    for (let k = 1; k <= 5; k++) {
      candXs.push(startX + srcDirSign * k * LANE);
      candXs.push(endX + tgtDirSign * k * LANE);
    }
    obstacles.forEach((ob) => {
      for (let k = 0; k < 4; k++) {
        candXs.push(ob.minX - 4 - k * LANE);
        candXs.push(ob.maxX + 4 + k * LANE);
        candYs.push(ob.minY - 4 - k * LANE);
        candYs.push(ob.maxY + 4 + k * LANE);
      }
    });

    const xs = buildSortedChannelAxis(exactXs, candXs);
    const ys = buildSortedChannelAxis(exactYs, candYs);
    const cols = xs.length;
    const rows = ys.length;

    const sCol = findCoordIndex(xs, startX);
    const sRow = findCoordIndex(ys, srcPos.y);
    const eCol = findCoordIndex(xs, endX);
    const eRow = findCoordIndex(ys, tgtPos.y);

    const initDir = srcDirSign > 0 ? 0 : 1;
    // Final stub goes from (endX, tgtPos.y) -> (tgtPos.x, tgtPos.y)
    const finalStubDir = tgtDirSign < 0 ? 0 : 1;

    // If blocks are temporarily dragged right over a stub, don't trap the endpoint
    const ignoreObs = new Set();
    obstacles.forEach((ob) => {
      if (
        (startX > ob.minX && startX < ob.maxX && srcPos.y > ob.minY && srcPos.y < ob.maxY) ||
        (endX > ob.minX && endX < ob.maxX && tgtPos.y > ob.minY && tgtPos.y < ob.maxY)
      ) {
        ignoreObs.add(ob.id);
      }
    });

    const bendCornerPenalty = (bx, by) => {
      for (let i = 0; i < placedSegments.length; i++) {
        const ps = placedSegments[i];
        if (ps.netId === myNetId) continue;
        const dist = ps.horiz
          ? pointToHorizSegDist(bx, by, ps.c, ps.a, ps.b)
          : pointToVertSegDist(bx, by, ps.c, ps.a, ps.b);
        if (dist < LANE - 0.5) return 3800;
      }
      return 0;
    };

    const BEND_COST = 950;
    const CROSSING_COST = 340;

    const heap = [];
    const bestG = new Float64Array(cols * rows * 4);
    bestG.fill(1e15);

    const startStateIdx = (sRow * cols + sCol) * 4 + initDir;
    bestG[startStateIdx] = 0;
    pushMinHeap(heap, {
      c: sCol,
      r: sRow,
      dir: initDir,
      g: 0,
      f: Math.abs(xs[eCol] - xs[sCol]) + Math.abs(ys[eRow] - ys[sRow]),
      parent: null,
      isGoal: false,
    });

    let solvedGoal = null;

    while (heap.length > 0) {
      const curr = popMinHeap(heap);
      if (curr.isGoal) {
        solvedGoal = curr;
        break;
      }

      const currIdx = (curr.r * cols + curr.c) * 4 + curr.dir;
      if (curr.g > bestG[currIdx] + 0.001) continue;

      const x1 = xs[curr.c];
      const y1 = ys[curr.r];

      // Check if we reached (eCol, eRow) and can transition cleanly onto the final horizontal pin stub
      if (curr.c === eCol && curr.r === eRow) {
        if (curr.dir !== oppositeDir[finalStubDir]) {
          let finishCost = curr.g;
          if (curr.dir !== finalStubDir) {
            finishCost += BEND_COST + 4 + bendCornerPenalty(x1, y1);
          }
          pushMinHeap(heap, {
            ...curr,
            g: finishCost,
            f: finishCost,
            isGoal: true,
          });
        }
      }

      for (let d = 0; d < 4; d++) {
        if (d === oppositeDir[curr.dir]) continue;
        const nc = curr.c + dirStep[d][0];
        const nr = curr.r + dirStep[d][1];
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;

        const x2 = xs[nc];
        const y2 = ys[nr];
        if (segmentHitsObstacle(x1, y1, x2, y2, ignoreObs.size ? ignoreObs : null)) continue;

        const segLen = Math.abs(x2 - x1) + Math.abs(y2 - y1);
        let stepCost = segLen;

        const isTurn = d !== curr.dir;
        if (isTurn) {
          stepCost += BEND_COST + bendCornerPenalty(x1, y1);
          // Subtle tie-breaker centering vertical segments between connected ports
          if (d === 2 || d === 3) {
            stepCost += Math.abs(x1 - midX) * 0.025;
          }
        }

        const isHoriz = d === 0 || d === 1;
        if (isHoriz) {
          const xa = Math.min(x1, x2);
          const xb = Math.max(x1, x2);
          for (let i = 0; i < placedSegments.length; i++) {
            const ps = placedSegments[i];
            if (ps.netId === myNetId) {
              if (ps.horiz && Math.abs(ps.c - y1) < 0.8) {
                const ov = Math.max(0, Math.min(xb, ps.b) - Math.max(xa, ps.a));
                stepCost -= ov * 0.65;
              }
              continue;
            }
            if (ps.horiz) {
              const dy = Math.abs(ps.c - y1);
              if (dy < LANE - 0.5 && Math.min(xb, ps.b) > Math.max(xa, ps.a) - 1.0) {
                stepCost += dy < 3 ? 25000 : 9500 + (LANE - dy) * 300;
              }
            } else {
              const vx = ps.c;
              const crossesX =
                d === 0 ? vx > x1 + 0.05 && vx <= x2 + 0.05 : vx >= x2 - 0.05 && vx < x1 - 0.05;
              if (crossesX && y1 >= ps.a - 0.5 && y1 <= ps.b + 0.5) {
                stepCost += CROSSING_COST;
                if (Math.min(Math.abs(y1 - ps.a), Math.abs(y1 - ps.b)) < LANE - 0.5) {
                  stepCost += 3800;
                }
              }
            }
          }
        } else {
          const ya = Math.min(y1, y2);
          const yb = Math.max(y1, y2);
          for (let i = 0; i < placedSegments.length; i++) {
            const ps = placedSegments[i];
            if (ps.netId === myNetId) {
              if (!ps.horiz && Math.abs(ps.c - x1) < 0.8) {
                const ov = Math.max(0, Math.min(yb, ps.b) - Math.max(ya, ps.a));
                stepCost -= ov * 0.65;
              }
              continue;
            }
            if (!ps.horiz) {
              const dx = Math.abs(ps.c - x1);
              if (dx < LANE - 0.5 && Math.min(yb, ps.b) > Math.max(ya, ps.a) - 1.0) {
                stepCost += dx < 3 ? 25000 : 9500 + (LANE - dx) * 300;
              }
            } else {
              const hy = ps.c;
              const crossesY =
                d === 2 ? hy > y1 + 0.05 && hy <= y2 + 0.05 : hy >= y2 - 0.05 && hy < y1 - 0.05;
              if (crossesY && x1 >= ps.a - 0.5 && x1 <= ps.b + 0.5) {
                stepCost += CROSSING_COST;
                if (Math.min(Math.abs(x1 - ps.a), Math.abs(x1 - ps.b)) < LANE - 0.5) {
                  stepCost += 3800;
                }
              }
            }
          }
        }

        const ng = Math.max(0, curr.g + stepCost);
        const nextIdx = (nr * cols + nc) * 4 + d;
        if (ng >= bestG[nextIdx]) continue;
        bestG[nextIdx] = ng;

        const h = Math.abs(xs[eCol] - x2) + Math.abs(ys[eRow] - y2);
        pushMinHeap(heap, {
          c: nc,
          r: nr,
          dir: d,
          g: ng,
          f: ng + h,
          parent: curr,
          isGoal: false,
        });
      }
    }

    if (!solvedGoal) {
      const pts = buildSimpleFallback();
      routedMap.set(ed.id, pts);
      recordPlacedPolyline(myNetId, pts);
      return;
    }

    const chain = [];
    let cur = solvedGoal;
    while (cur) {
      if (!cur.isGoal) {
        chain.push({ x: xs[cur.c], y: ys[cur.r] });
      }
      cur = cur.parent;
    }
    chain.reverse();

    const fullPts = simplifyOrthogonalPoints([
      { x: srcPos.x, y: srcPos.y },
      ...chain,
      { x: tgtPos.x, y: tgtPos.y },
    ]);

    routedMap.set(ed.id, fullPts);
    recordPlacedPolyline(myNetId, fullPts);
  });

  // Compute schematic solder junction dots where 3+ arms of the SAME net meet (excluding port circles)
  const portCoords = Object.values(portPositions);
  const segsByNet = new Map();
  placedSegments.forEach((ps) => {
    if (!segsByNet.has(ps.netId)) segsByNet.set(ps.netId, []);
    segsByNet.get(ps.netId).push(ps);
  });

  segsByNet.forEach((segs, netId) => {
    if (segs.length < 2) return;
    const candidatePts = [];
    const addCand = (x, y) => {
      if (portCoords.some((pp) => Math.hypot(pp.x - x, pp.y - y) < 5)) return;
      if (!candidatePts.some((cp) => Math.hypot(cp.x - x, cp.y - y) < 1.5)) {
        candidatePts.push({ x, y });
      }
    };

    segs.forEach((s) => {
      if (s.horiz) {
        addCand(s.a, s.c);
        addCand(s.b, s.c);
      } else {
        addCand(s.c, s.a);
        addCand(s.c, s.b);
      }
    });

    candidatePts.forEach((pt) => {
      let armN = false;
      let armS = false;
      let armE = false;
      let armW = false;
      segs.forEach((s) => {
        if (s.horiz && Math.abs(s.c - pt.y) < 1.2 && pt.x >= s.a - 1.2 && pt.x <= s.b + 1.2) {
          if (pt.x > s.a + 1.8) armW = true;
          if (pt.x < s.b - 1.8) armE = true;
        } else if (!s.horiz && Math.abs(s.c - pt.x) < 1.2 && pt.y >= s.a - 1.2 && pt.y <= s.b + 1.2) {
          if (pt.y > s.a + 1.8) armN = true;
          if (pt.y < s.b - 1.8) armS = true;
        }
      });
      const degree = (armN ? 1 : 0) + (armS ? 1 : 0) + (armE ? 1 : 0) + (armW ? 1 : 0);
      if (degree >= 3) {
        junctionDots.push({
          key: `${netId}_${Math.round(pt.x)}_${Math.round(pt.y)}`,
          x: pt.x,
          y: pt.y,
          color: netColorMap.get(netId) || '#38bdf8',
        });
      }
    });
  });

  return { routedMap, junctionDots };
}

function pointsToRoundedSvgPath(pts, radius = 2.5) {
  if (!pts || pts.length < 2) return '';
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];
    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);
    const r = Math.min(radius, len1 / 2, len2 / 2);
    if (r < 1.0) {
      d += ` L ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
      continue;
    }
    const p1x = curr.x - (v1x / len1) * r;
    const p1y = curr.y - (v1y / len1) * r;
    const p2x = curr.x + (v2x / len2) * r;
    const p2y = curr.y + (v2y / len2) * r;
    d += ` L ${p1x.toFixed(1)} ${p1y.toFixed(1)} Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${p2x.toFixed(1)} ${p2y.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

// ============================================================================
// 6. ARTIFACT GENERATORS (YAML, BOM CSV, LINUX DTO, PYTHON BRING-UP)
// ============================================================================

function generateArtifacts(sheetId, nodes, edges) {
  const hostNode = nodes.find((n) => n.moduleId === 'rpi_40pin_host');
  const hostVar = HOST_VARIANTS[hostNode?.variant || 'rpi_3b_plus'];

  const yamlLines = [
    `# SchemaBlock Validated Carrier Sheet`,
    `schema_version: "0.3"`,
    `sheet_id: ${sheetId}`,
    `host_target: ${hostVar.id}`,
    `extends: ${hostVar.extends}`,
    `modules:`,
    ...nodes.map((n) => {
      const lines = [
        `  - instance_id: ${n.id}`,
        `    module: ${n.moduleId}`,
        `    ground_domain: ${n.groundDomain || 'GND_SYS'}`,
      ];
      if (n.variant) lines.push(`    variant: ${n.variant}`);
      if (n.i2cAddr) lines.push(`    i2c_address: "${n.i2cAddr}"`);
      if (n.jointType) lines.push(`    joint_mode: ${n.jointType}`);
      if (n.portSides && Object.keys(n.portSides).length > 0) {
        const pairs = Object.entries(n.portSides)
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ');
        lines.push(`    port_sides: { ${pairs} }`);
      }
      if (Array.isArray(n.portOrder) && n.portOrder.length > 0) {
        lines.push(`    port_order: [${n.portOrder.join(', ')}]`);
      }
      lines.push(`    layout: { x: ${Math.round(n.x)}, y: ${Math.round(n.y)} }`);
      return lines.join('\n');
    }),
    `connections:`,
    ...edges.map((e) => {
      const extra = e.jointType && e.jointType !== 'none' ? `, joint: ${e.jointType}` : '';
      return `  - { from: "${e.sourceNodeId}.${e.sourcePortId}", to: "${e.targetNodeId}.${e.targetPortId}"${extra} }`;
    }),
  ];

  const bomMap = new Map();
  nodes.forEach((n) => {
    const mod = MODULE_LIBRARY[n.moduleId];
    (mod?.bom || []).forEach((item) => {
      const prev = bomMap.get(item.mpn);
      if (prev) {
        prev.qty += 1;
        prev.refs.push(`${n.id}_${item.ref}`);
      } else {
        bomMap.set(item.mpn, {
          ...item,
          qty: 1,
          refs: [`${n.id}_${item.ref}`],
        });
      }
    });
  });

  let totalCost = 0;
  const bomRows = ['Refs,Qty,MPN,Manufacturer,Description,Supplier,Unit_USD,Ext_USD'];
  bomMap.forEach((b) => {
    const ext = b.qty * b.cost;
    totalCost += ext;
    bomRows.push(
      `"${b.refs.join(' ')}",${b.qty},${b.mpn},"${b.mfg}","${b.desc}",${b.supplier},${b.cost.toFixed(2)},${ext.toFixed(2)}`
    );
  });
  bomRows.push(`# Estimated Board Module BOM Total: $${totalCost.toFixed(2)} USD`);

  const i2cNodes = nodes.filter((n) => n.i2cAddr);
  const dts = [
    `/dts-v1/;`,
    `/plugin/;`,
    `/* Generated by SchemaBlock for ${sheetId} (${hostVar.name}) */`,
    `/ {`,
    `    compatible = "${hostVar.id === 'nxp_frdm_imx93' ? 'fsl,imx93' : 'brcm,bcm2835'}";`,
    `    fragment@0 {`,
    `        target = <&i2c1>;`,
    `        __overlay__ {`,
    `            status = "okay";`,
    `            #address-cells = <1>;`,
    `            #size-cells = <0>;`,
    ...i2cNodes.map((n) => {
      const addrHex = n.i2cAddr.replace('0x', '');
      const compat =
        n.moduleId === 'i2c_1wire_bridge'
          ? 'maxim,ds2482'
          : n.moduleId === 'bme280_sensor'
          ? 'bosch,bme280'
          : 'nxp,pca9548';
      return [
        `            ${n.id}@${addrHex} {`,
        `                compatible = "${compat}";`,
        `                reg = <${n.i2cAddr}>;`,
        `            };`,
      ].join('\n');
    }),
    `        };`,
    `    };`,
    `};`,
  ].join('\n');

  const py = [
    `#!/usr/bin/env python3`,
    `"""SchemaBlock Functional Bring-Up Test for ${sheetId}"""`,
    `import subprocess`,
    `import pathlib`,
    ``,
    `EXPECTED_I2C = [${i2cNodes.map((n) => `"${n.i2cAddr}"`).join(', ')}]`,
    ``,
    `def check_i2c_bus(bus=1):`,
    `    print(f"[1/2] Scanning /dev/i2c-{bus} for {EXPECTED_I2C}...")`,
    `    out = subprocess.check_output(["i2cdetect", "-y", str(bus)], text=True)`,
    `    print(out)`,
    `    for addr in EXPECTED_I2C:`,
    `        token = addr.lower().replace("0x", "")`,
    `        assert token in out.lower(), f"Missing expected I2C device at {addr}!"`,
    `    print("PASS: All expected I2C addresses acknowledged.")`,
    ``,
    `def check_1wire_probes():`,
    `    w1_root = pathlib.Path("/sys/bus/w1/devices")`,
    `    if w1_root.exists():`,
    `        probes = list(w1_root.glob("28-*"))`,
    `        print(f"[2/2] Found {len(probes)} DS18B20 1-Wire probe(s):", [p.name for p in probes])`,
    ``,
    `if __name__ == "__main__":`,
    `    check_i2c_bus(1)`,
    `    check_1wire_probes()`,
  ].join('\n');

  return {
    yaml: yamlLines.join('\n'),
    bom: bomRows.join('\n'),
    dts,
    py,
  };
}

// ============================================================================
// 7. MAIN REACT COMPONENT
// ============================================================================

export default function App() {
  const initialPreset = PRESETS.isolated_bus_valid;
  const [presetKey, setPresetKey] = useState('isolated_bus_valid');
  const [sheetId, setSheetId] = useState(initialPreset.sheetId);
  const [nodes, setNodes] = useState(initialPreset.nodes);
  const [edges, setEdges] = useState(initialPreset.edges);

  const [selectedNodeId, setSelectedNodeId] = useState('n_isomux');
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [inspectorTab, setInspectorTab] = useState('config'); // 'config' | 'related' | 'erc'
  const [routingMode, setRoutingMode] = useState('smart'); // 'smart' | 'direct'
  const [searchQuery, setSearchQuery] = useState('');

  // Side panel widths & collapse toggles for shrinking panels while wiring
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [leftWidth, setLeftWidth] = useState(256);
  const [rightWidth, setRightWidth] = useState(324);

  // Collapsible sections in the right-hand block configuration panel
  const [collapsedSections, setCollapsedSections] = useState({
    overview: false,
    addressing: false,
    pins: false,
    docs: false,
  });

  // Drag-and-drop state for reordering pins in the right inspector
  const [dragPinId, setDragPinId] = useState(null);
  const [dropPinTarget, setDropPinTarget] = useState(null); // { side: 'left'|'right', index: number }

  // Wire Visibility Layer Toggles (Power, Ground, Signals)
  const [wireVisibility, setWireVisibility] = useState({
    power: true,
    ground: true,
    signal: true,
  });

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState('yaml');

  const [viewport, setViewport] = useState({ x: 40, y: 40, zoom: 0.92 });
  const canvasRef = useRef(null);
  const worldRef = useRef(null);
  const portDotRefs = useRef(new Map());
  const nodeCardRefs = useRef(new Map());

  const [portPositions, setPortPositions] = useState({});
  const [nodeSizes, setNodeSizes] = useState({});

  const [dragState, setDragState] = useState(null);
  const [draftWire, setDraftWire] = useState(null);

  // Live ERC + Galvanic Isolation engine (always checks ALL edges, even hidden layers)
  const erc = useMemo(() => runErcEngine(nodes, edges), [nodes, edges]);

  // Helper to get bus category for an edge
  const getEdgeCategory = useCallback(
    (ed) => {
      const srcNode = nodes.find((n) => n.id === ed.sourceNodeId);
      const srcPort = MODULE_LIBRARY[srcNode?.moduleId]?.ports.find(
        (p) => p.id === ed.sourcePortId
      );
      const bStyle = BUS_STYLES[srcPort?.bus] || BUS_STYLES.I2C;
      return bStyle.category || 'signal';
    },
    [nodes]
  );

  // Filter visible edges based on layer toggles (note: breach edges stay visible or follow layer toggle)
  const visibleEdges = useMemo(() => {
    return edges.filter((ed) => {
      const cat = getEdgeCategory(ed);
      return Boolean(wireVisibility[cat]);
    });
  }, [edges, getEdgeCategory, wireVisibility]);

  // Track which ports have connected wires that are currently hidden so we can show a subtle indicator on the dot
  const hiddenConnectedPorts = useMemo(() => {
    const hiddenSet = new Set();
    edges.forEach((ed) => {
      const cat = getEdgeCategory(ed);
      if (!wireVisibility[cat]) {
        hiddenSet.add(`${ed.sourceNodeId}:${ed.sourcePortId}`);
        hiddenSet.add(`${ed.targetNodeId}:${ed.targetPortId}`);
      }
    });
    return hiddenSet;
  }, [edges, getEdgeCategory, wireVisibility]);

  // Minimum-bend schematic orthogonal channel router + same-net junction dots
  const { routedMap: routedPaths, junctionDots } = useMemo(
    () => routeAllVisibleEdges(visibleEdges, nodes, nodeSizes, portPositions, routingMode),
    [visibleEdges, nodes, nodeSizes, portPositions, routingMode]
  );

  // Measure port dot centers & card bounding boxes in world coordinates
  const measureWorldGeometry = useCallback(() => {
    const worldEl = worldRef.current;
    if (!worldEl) return;
    const worldRect = worldEl.getBoundingClientRect();
    const z = viewport.zoom || 1;

    const nextPorts = {};
    portDotRefs.current.forEach((dotEl, key) => {
      if (!dotEl) return;
      const r = dotEl.getBoundingClientRect();
      nextPorts[key] = {
        x: (r.left + r.width / 2 - worldRect.left) / z,
        y: (r.top + r.height / 2 - worldRect.top) / z,
      };
    });

    const nextSizes = {};
    nodeCardRefs.current.forEach((cardEl, nid) => {
      if (!cardEl) return;
      const r = cardEl.getBoundingClientRect();
      nextSizes[nid] = {
        width: r.width / z,
        height: r.height / z,
      };
    });

    setPortPositions(nextPorts);
    setNodeSizes(nextSizes);
  }, [viewport.zoom]);

  useLayoutEffect(() => {
    measureWorldGeometry();
  }, [nodes, edges, viewport, measureWorldGeometry]);

  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureWorldGeometry());
    ro.observe(canvasEl);
    nodeCardRefs.current.forEach((el) => {
      if (el) ro.observe(el);
    });
    return () => ro.disconnect();
  }, [nodes, measureWorldGeometry]);

  const zoomToExtents = useCallback(
    (targetNodes = nodes) => {
      const canvasEl = canvasRef.current;
      if (!canvasEl || targetNodes.length === 0) return;
      const rect = canvasEl.getBoundingClientRect();
      const pad = 75;

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      targetNodes.forEach((n) => {
        const sz = nodeSizes[n.id] || { width: 276, height: 210 };
        minX = Math.min(minX, n.x);
        minY = Math.min(minY, n.y);
        maxX = Math.max(maxX, n.x + sz.width);
        maxY = Math.max(maxY, n.y + sz.height);
      });

      const contentW = Math.max(300, maxX - minX);
      const contentH = Math.max(220, maxY - minY);
      const availW = Math.max(240, rect.width - pad * 2);
      const availH = Math.max(200, rect.height - pad * 2);

      const nextZoom = Math.max(0.45, Math.min(1.18, Math.min(availW / contentW, availH / contentH)));
      const nextX = (rect.width - contentW * nextZoom) / 2 - minX * nextZoom;
      const nextY = (rect.height - contentH * nextZoom) / 2 - minY * nextZoom;

      setViewport({ x: nextX, y: nextY, zoom: nextZoom });
    },
    [nodes, nodeSizes]
  );

  useEffect(() => {
    const t = setTimeout(() => zoomToExtents(), 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        zoomToExtents();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedEdgeId) {
        setEdges((prev) => prev.filter((ed) => ed.id !== selectedEdgeId));
        setSelectedEdgeId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomToExtents, selectedEdgeId]);

  const loadPreset = (key) => {
    const p = PRESETS[key];
    if (!p) return;
    setPresetKey(key);
    setSheetId(p.sheetId);
    setNodes(p.nodes.map((n) => ({ ...n })));
    setEdges(p.edges.map((e) => ({ ...e })));
    setSelectedNodeId(p.nodes[0]?.id || null);
    setSelectedEdgeId(null);
    setTimeout(() => zoomToExtents(p.nodes), 40);
  };

  useEffect(() => {
    const handleMove = (e) => {
      if (dragState?.type === 'pan') {
        setViewport((v) => ({
          ...v,
          x: dragState.origPanX + (e.clientX - dragState.startX),
          y: dragState.origPanY + (e.clientY - dragState.startY),
        }));
      } else if (dragState?.type === 'node') {
        const dx = (e.clientX - dragState.startX) / viewport.zoom;
        const dy = (e.clientY - dragState.startY) / viewport.zoom;
        setNodes((prev) =>
          prev.map((n) =>
            n.id === dragState.nodeId
              ? {
                  ...n,
                  x: Math.round((dragState.origX + dx) / 12) * 12,
                  y: Math.round((dragState.origY + dy) / 12) * 12,
                }
              : n
          )
        );
      } else if (dragState?.type === 'resize-left') {
        const nextW = Math.max(180, Math.min(380, dragState.origWidth + (e.clientX - dragState.startX)));
        setLeftWidth(nextW);
      } else if (dragState?.type === 'resize-right') {
        const nextW = Math.max(220, Math.min(480, dragState.origWidth - (e.clientX - dragState.startX)));
        setRightWidth(nextW);
      } else if (draftWire && worldRef.current) {
        const wr = worldRef.current.getBoundingClientRect();
        setDraftWire((dw) =>
          dw
            ? {
                ...dw,
                currX: (e.clientX - wr.left) / viewport.zoom,
                currY: (e.clientY - wr.top) / viewport.zoom,
              }
            : null
        );
      }
    };

    const handleUp = () => {
      setDragState(null);
      setDraftWire(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [dragState, draftWire, viewport.zoom]);

  const handleWheel = (e) => {
    if (!canvasRef.current) return;
    e.preventDefault();
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.09 : 0.92;
    setViewport((v) => {
      const nextZoom = Math.max(0.35, Math.min(1.8, v.zoom * factor));
      return {
        zoom: nextZoom,
        x: mx - ((mx - v.x) / v.zoom) * nextZoom,
        y: my - ((my - v.y) / v.zoom) * nextZoom,
      };
    });
  };

  const startPortWire = (e, nodeId, port) => {
    e.stopPropagation();
    const key = `${nodeId}:${port.id}`;
    const pos = portPositions[key];
    if (!pos) return;

    // Ensure the wire layer for the drafted wire is visible so the user sees it immediately
    const cat = (BUS_STYLES[port.bus] || BUS_STYLES.I2C).category;
    if (!wireVisibility[cat]) {
      setWireVisibility((prev) => ({ ...prev, [cat]: true }));
    }

    setDraftWire({
      nodeId,
      portId: port.id,
      dir: port.dir,
      bus: port.bus,
      startX: pos.x,
      startY: pos.y,
      currX: pos.x,
      currY: pos.y,
    });
  };

  const completePortWire = (e, nodeId, port) => {
    e.stopPropagation();
    if (!draftWire || draftWire.nodeId === nodeId) {
      setDraftWire(null);
      return;
    }
    let sourceNodeId = draftWire.nodeId;
    let sourcePortId = draftWire.portId;
    let targetNodeId = nodeId;
    let targetPortId = port.id;

    if (draftWire.dir === 'in' && port.dir === 'out') {
      sourceNodeId = nodeId;
      sourcePortId = port.id;
      targetNodeId = draftWire.nodeId;
      targetPortId = draftWire.portId;
    }

    const exists = edges.some(
      (ed) =>
        ed.sourceNodeId === sourceNodeId &&
        ed.sourcePortId === sourcePortId &&
        ed.targetNodeId === targetNodeId &&
        ed.targetPortId === targetPortId
    );

    if (!exists) {
      const newId = `e_${Date.now().toString(36)}`;
      setEdges((prev) => [
        ...prev,
        { id: newId, sourceNodeId, sourcePortId, targetNodeId, targetPortId, jointType: 'none' },
      ]);
      setSelectedEdgeId(newId);
      setSelectedNodeId(null);
    }
    setDraftWire(null);
  };

  // Toggle an individual port between Left and Right sides of a block
  const flipNodePortSide = (nodeId, port) => {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== nodeId) return n;
        const currSide = getEffectivePortSide(n, port);
        const nextSide = currSide === 'left' ? 'right' : 'left';
        const nextSides = { ...(n.portSides || {}) };
        if (nextSide === port.side) delete nextSides[port.id];
        else nextSides[port.id] = nextSide;
        return { ...n, portSides: nextSides };
      })
    );
  };

  // Reorder a pin onto targetSide at targetIndex (via drag-and-drop or up/down nudge)
  const moveNodePortToPosition = (nodeId, portId, targetSide, targetIndex) => {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== nodeId) return n;
        const mod = MODULE_LIBRARY[n.moduleId];
        if (!mod) return n;
        const portDef = mod.ports.find((p) => p.id === portId);
        if (!portDef) return n;

        const ordered = getOrderedPortsForNode(n, mod);
        const leftIds = ordered
          .filter((p) => getEffectivePortSide(n, p) === 'left' && p.id !== portId)
          .map((p) => p.id);
        const rightIds = ordered
          .filter((p) => getEffectivePortSide(n, p) === 'right' && p.id !== portId)
          .map((p) => p.id);

        const destList = targetSide === 'left' ? leftIds : rightIds;
        const clampedIdx = Math.max(0, Math.min(destList.length, targetIndex));
        destList.splice(clampedIdx, 0, portId);

        const nextSides = { ...(n.portSides || {}) };
        if (targetSide === portDef.side) delete nextSides[portId];
        else nextSides[portId] = targetSide;

        return {
          ...n,
          portSides: nextSides,
          portOrder: [...leftIds, ...rightIds],
        };
      })
    );
  };

  const resetNodePortSides = (nodeId) => {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== nodeId) return n;
        const copy = { ...n };
        delete copy.portSides;
        delete copy.portOrder;
        return copy;
      })
    );
  };

  const toggleConfigSection = (secKey) => {
    setCollapsedSections((prev) => ({ ...prev, [secKey]: !prev[secKey] }));
  };

  const addModuleToCanvas = (moduleId) => {
    const mod = MODULE_LIBRARY[moduleId];
    if (!mod) return;
    const id = `n_${moduleId.split('_')[0]}_${Math.floor(100 + Math.random() * 899)}`;
    const newNode = {
      id,
      moduleId,
      x: Math.round((260 - viewport.x) / viewport.zoom / 24) * 24,
      y: Math.round((180 - viewport.y) / viewport.zoom / 24) * 24,
      groundDomain: mod.defaultGround || 'GND_SYS',
      ...(mod.defaultI2cAddr ? { i2cAddr: mod.defaultI2cAddr } : {}),
      ...(moduleId === 'rpi_40pin_host' ? { variant: 'rpi_3b_plus' } : {}),
      ...(mod.isGroundJointBlock ? { jointType: 'ferrite_bead' } : {}),
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
    setInspectorTab('config');
  };

  const swapNodeModule = (nodeId, newModuleId) => {
    const newMod = MODULE_LIBRARY[newModuleId];
    if (!newMod) return;
    const validPortIds = new Set(newMod.ports.map((p) => p.id));

    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId
          ? {
              ...n,
              moduleId: newModuleId,
              portSides: undefined,
              portOrder: undefined,
              groundDomain: newMod.defaultGround || n.groundDomain,
              i2cAddr: newMod.defaultI2cAddr || n.i2cAddr,
            }
          : n
      )
    );

    setEdges((prev) =>
      prev.filter((ed) => {
        if (ed.sourceNodeId === nodeId && !validPortIds.has(ed.sourcePortId)) return false;
        if (ed.targetNodeId === nodeId && !validPortIds.has(ed.targetPortId)) return false;
        return true;
      })
    );
  };

  const deleteSelectedNode = (nodeId) => {
    setNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setEdges((prev) => prev.filter((e) => e.sourceNodeId !== nodeId && e.targetNodeId !== nodeId));
    setSelectedNodeId(null);
  };

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return Object.values(MODULE_LIBRARY).filter((m) => {
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [searchQuery]);

  const artifacts = useMemo(() => generateArtifacts(sheetId, nodes, edges), [sheetId, nodes, edges]);
  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const selectedMod = selectedNode ? MODULE_LIBRARY[selectedNode.moduleId] : null;
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId) || null;

  const toggleLayer = (key) => {
    setWireVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const signalsOnlyActive =
    wireVisibility.signal && !wireVisibility.power && !wireVisibility.ground;

  const bothPanelsShrunk = leftCollapsed && rightCollapsed;

  return (
    <div className="h-screen w-full bg-slate-950 text-slate-100 flex flex-col overflow-hidden select-none font-sans">
      {/* ====================================================================
          TOP TOOLBAR
      ==================================================================== */}
      <header className="px-4 py-2 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0 z-20">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
              <Cpu className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-sm font-bold tracking-tight text-white flex items-center gap-1.5">
              SchemaBlock
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                v0.4
              </span>
            </div>
          </div>

          <div className="h-5 w-px bg-slate-800" />

          {/* Demo Preset Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-400 font-medium">Preset:</span>
            <select
              value={presetKey}
              onChange={(e) => loadPreset(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs text-slate-100 focus:outline-none focus:border-emerald-400"
            >
              {Object.entries(PRESETS).map(([k, p]) => (
                <option key={k} value={k}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Wire Layer Visibility Filters */}
          <div className="flex items-center gap-1 bg-slate-950/90 border border-slate-800 rounded-lg px-2 py-0.5">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-1 font-semibold">
              Wires:
            </span>
            <button
              onClick={() => toggleLayer('power')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 border transition ${
                wireVisibility.power
                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-200'
                  : 'bg-slate-900 border-slate-800 text-slate-500 line-through'
              }`}
              title="Show or hide Power rail wires"
            >
              {wireVisibility.power ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              Power
            </button>
            <button
              onClick={() => toggleLayer('ground')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 border transition ${
                wireVisibility.ground
                  ? 'bg-slate-500/25 border-slate-400/40 text-slate-200'
                  : 'bg-slate-900 border-slate-800 text-slate-500 line-through'
              }`}
              title="Show or hide Ground wires"
            >
              {wireVisibility.ground ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              GND
            </button>
            <button
              onClick={() => toggleLayer('signal')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 border transition ${
                wireVisibility.signal
                  ? 'bg-sky-500/20 border-sky-400/40 text-sky-200'
                  : 'bg-slate-900 border-slate-800 text-slate-500 line-through'
              }`}
              title="Show or hide Data/Signal bus wires (I2C, 1-Wire, SPI, UART)"
            >
              {wireVisibility.signal ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              Signals
            </button>
            <button
              onClick={() =>
                setWireVisibility(
                  signalsOnlyActive
                    ? { power: true, ground: true, signal: true }
                    : { power: false, ground: false, signal: true }
                )
              }
              className="ml-0.5 px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
              title="Quick-toggle between Signals Only and All Wires"
            >
              {signalsOnlyActive ? 'Show All' : 'Signals Only'}
            </button>
          </div>

          {/* Wire Routing Mode Toggle */}
          <button
            onClick={() => setRoutingMode((m) => (m === 'smart' ? 'direct' : 'smart'))}
            className={`px-2 py-1 rounded-md text-xs font-medium border flex items-center gap-1.5 transition ${
              routingMode === 'smart'
                ? 'bg-sky-500/15 border-sky-400/40 text-sky-200'
                : 'bg-slate-800 border-slate-700 text-slate-300'
            }`}
            title="Toggle minimum-bend 90° orthogonal channel wire routing"
          >
            <GitBranch className="w-3.5 h-3.5" />
            {routingMode === 'smart' ? 'Route: Clean 90°' : 'Route: Simple'}
          </button>
        </div>

        {/* Center ERC Status & Zoom / Output Controls */}
        <div className="flex items-center gap-2">
          {erc.errors.length === 0 ? (
            <button
              onClick={() => setInspectorTab('erc')}
              className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-medium flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              ERC Clean ({erc.isolationBarriers.length} ISO OK)
            </button>
          ) : (
            <button
              onClick={() => setInspectorTab('erc')}
              className="px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-200 text-xs font-semibold flex items-center gap-1.5 animate-pulse"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              {erc.errors.length} ERC Error{erc.errors.length > 1 ? 's' : ''}
            </button>
          )}

          {erc.intentionalJoints.length > 0 && (
            <button
              onClick={() => setInspectorTab('erc')}
              className="px-2 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs font-medium flex items-center gap-1"
            >
              <Anchor className="w-3 h-3" />
              {erc.intentionalJoints.length} Joint
            </button>
          )}

          <div className="h-5 w-px bg-slate-800" />

          <button
            onClick={() =>
              setViewport((v) => ({ ...v, zoom: Math.min(1.8, Number((v.zoom + 0.12).toFixed(2))) }))
            }
            className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono text-slate-400 w-10 text-center">
            {Math.round(viewport.zoom * 100)}%
          </span>
          <button
            onClick={() =>
              setViewport((v) => ({ ...v, zoom: Math.max(0.35, Number((v.zoom - 0.12).toFixed(2))) }))
            }
            className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => zoomToExtents()}
            className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-100 flex items-center gap-1"
            title="Zoom to Extents (Shortcut: F)"
          >
            <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
            Fit
          </button>
          <button
            onClick={() => {
              const shrink = !bothPanelsShrunk;
              setLeftCollapsed(shrink);
              setRightCollapsed(shrink);
            }}
            className={`px-2 py-1 rounded-md border text-xs font-medium flex items-center gap-1 ${
              bothPanelsShrunk
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
            }`}
            title="Shrink or expand both side panels while editing connections"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            {bothPanelsShrunk ? 'Expand Panels' : 'Shrink Panels'}
          </button>
          <button
            onClick={() => setDrawerOpen((o) => !o)}
            className={`px-2.5 py-1 rounded-md border text-xs font-medium flex items-center gap-1.5 ${
              drawerOpen
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            Outputs
          </button>
        </div>
      </header>

      {/* ====================================================================
          MAIN 3-COLUMN WORKSPACE
      ==================================================================== */}
      <div className="flex-1 flex min-h-0">
        {/* LEFT SIDEBAR: SEARCHABLE BLOCK CATALOG (COLLAPSIBLE & RESIZABLE) */}
        {leftCollapsed ? (
          <aside className="w-10 bg-slate-900/90 border-r border-slate-800 flex flex-col items-center py-2.5 gap-3 shrink-0">
            <button
              onClick={() => setLeftCollapsed(false)}
              className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
              title="Expand Block Catalog"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <div
              onClick={() => setLeftCollapsed(false)}
              className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 cursor-pointer hover:text-slate-200"
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              Block Catalog ({filteredCatalog.length})
            </div>
          </aside>
        ) : (
          <aside
            style={{ width: `${leftWidth}px` }}
            className="bg-slate-900/80 border-r border-slate-800 flex flex-col shrink-0 relative"
          >
            <div className="p-3 border-b border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">
                  Block Catalog ({filteredCatalog.length})
                </span>
                <button
                  onClick={() => setLeftCollapsed(true)}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 shrink-0"
                  title="Shrink Block Catalog sidebar"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search I2C, isolated, ferrite..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-md pl-8 pr-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {filteredCatalog.map((mod) => (
                <div
                  key={mod.id}
                  className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 hover:border-slate-600 transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-100 leading-snug">
                        {mod.name}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1 flex flex-wrap items-center gap-1">
                        <span>{mod.category}</span>
                        {mod.inRepoYaml ? (
                          <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono">
                            modules/
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono">
                            demo
                          </span>
                        )}
                        {mod.isolatedBarrier && (
                          <span className="px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-mono">
                            2.5kV ISO
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => addModuleToCanvas(mod.id)}
                      className="p-1 rounded bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 shrink-0"
                      title={`Add ${mod.name} to sheet`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-2.5 border-t border-slate-800 bg-slate-950/60 text-[11px] text-slate-400 space-y-1">
              <div className="font-medium text-slate-300">Tips</div>
              <div>• Drag pins in Config to reorder or move L/R</div>
              <div>• Drag panel edges or click &lsaquo;/&rsaquo; to shrink</div>
              <div>• Press <span className="font-mono text-slate-200">F</span> to fit sheet to screen</div>
            </div>

            {/* Draggable right resize handle */}
            <div
              onPointerDown={(e) => {
                e.preventDefault();
                setDragState({
                  type: 'resize-left',
                  startX: e.clientX,
                  origWidth: leftWidth,
                });
              }}
              className="absolute top-0 right-0 w-1.5 h-full cursor-col-resize hover:bg-emerald-400/40 transition-colors z-30"
              title="Drag to resize Catalog panel"
            />
          </aside>
        )}

        {/* CENTER: INTERACTIVE BLOCK CANVAS + LIVE OUTPUT DRAWER */}
        <main className="flex-1 flex flex-col min-w-0 relative">
          <div
            ref={canvasRef}
            onWheel={handleWheel}
            onPointerDown={(e) => {
              if (e.target === canvasRef.current || e.target.dataset.canvasBg === 'true') {
                setSelectedNodeId(null);
                setSelectedEdgeId(null);
                setDragState({
                  type: 'pan',
                  startX: e.clientX,
                  startY: e.clientY,
                  origPanX: viewport.x,
                  origPanY: viewport.y,
                });
              }
            }}
            data-canvas-bg="true"
            className="flex-1 relative overflow-hidden cursor-grab active:cursor-grabbing"
            style={{
              backgroundColor: '#060a13',
              backgroundImage: 'radial-gradient(#1e293b 1px, transparent 1px)',
              backgroundSize: `${24 * viewport.zoom}px ${24 * viewport.zoom}px`,
              backgroundPosition: `${viewport.x}px ${viewport.y}px`,
            }}
          >
            {/* Subtle Banner when Wire Layers are Hidden */}
            {(!wireVisibility.power || !wireVisibility.ground || !wireVisibility.signal) && (
              <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-md bg-slate-900/90 border border-slate-700 text-[11px] text-slate-300 flex items-center gap-2 shadow">
                <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  Hidden layers:{' '}
                  {[
                    !wireVisibility.power && 'Power',
                    !wireVisibility.ground && 'GND',
                    !wireVisibility.signal && 'Signals',
                  ]
                    .filter(Boolean)
                    .join(', ')}{' '}
                  (ringed dots remain connected in ERC)
                </span>
              </div>
            )}

            {/* SHARED WORLD TRANSFORM LAYER */}
            <div
              ref={worldRef}
              style={{
                transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
                transformOrigin: '0 0',
              }}
              className="absolute top-0 left-0 w-0 h-0"
            >
              {/* SVG WIRE LAYER */}
              <svg
                className="overflow-visible pointer-events-none"
                style={{ position: 'absolute', left: 0, top: 0, width: 1, height: 1, zIndex: 5 }}
              >
                {visibleEdges.map((ed) => {
                  const pts = routedPaths.get(ed.id);
                  if (!pts || pts.length < 2) return null;

                  const srcNode = nodes.find((n) => n.id === ed.sourceNodeId);
                  const srcPort = MODULE_LIBRARY[srcNode?.moduleId]?.ports.find(
                    (p) => p.id === ed.sourcePortId
                  );
                  const busStyle = BUS_STYLES[srcPort?.bus] || BUS_STYLES.I2C;

                  const isBreach = erc.breachEdgeIds.has(ed.id);
                  const isAdvisory = erc.advisoryEdgeIds.has(ed.id);
                  const isSelected = selectedEdgeId === ed.id;

                  const strokeColor = isBreach
                    ? '#fb7185'
                    : isAdvisory
                    ? '#fbbf24'
                    : busStyle.stroke;

                  const d = pointsToRoundedSvgPath(pts, 2.5);
                  const midPt = pts[Math.floor(pts.length / 2)] || pts[0];

                  return (
                    <g key={ed.id} className="pointer-events-auto cursor-pointer">
                      <path
                        d={d}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={13}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setSelectedEdgeId(ed.id);
                          setSelectedNodeId(null);
                          setInspectorTab('config');
                        }}
                      />
                      {/* Dark crossing bridge halo underneath each wire so 90° non-connected crossings stay clear */}
                      <path
                        d={d}
                        fill="none"
                        stroke="#060a13"
                        strokeWidth={isSelected ? 7.5 : 5.8}
                        strokeLinecap="butt"
                      />
                      {isSelected && (
                        <path
                          d={d}
                          fill="none"
                          stroke="#ffffff"
                          strokeOpacity={0.35}
                          strokeWidth={6.5}
                          strokeLinecap="round"
                        />
                      )}
                      <path
                        d={d}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={isBreach || isSelected ? 3.1 : 2.2}
                        strokeDasharray={isBreach ? '7 5' : isAdvisory ? '5 4' : undefined}
                        strokeLinecap="round"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setSelectedEdgeId(ed.id);
                          setSelectedNodeId(null);
                          setInspectorTab('config');
                        }}
                      />
                      {isAdvisory && (
                        <g transform={`translate(${midPt.x - 28}, ${midPt.y - 10})`}>
                          <rect
                            width="56"
                            height="18"
                            rx="4"
                            fill="#1e1b4b"
                            stroke="#fbbf24"
                            strokeWidth="1.2"
                          />
                          <text
                            x="28"
                            y="12.5"
                            textAnchor="middle"
                            fill="#fde68a"
                            fontSize="9"
                            fontFamily="monospace"
                          >
                            JOINT
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}

                {/* Schematic Solder Junction Dots where Same-Net Branches Split */}
                {junctionDots.map((jd) => (
                  <circle
                    key={jd.key}
                    cx={jd.x}
                    cy={jd.y}
                    r={3.8}
                    fill={jd.color}
                    stroke="#060a13"
                    strokeWidth={1.4}
                  />
                ))}

                {draftWire && (
                  <path
                    d={`M ${draftWire.startX} ${draftWire.startY} L ${draftWire.currX} ${draftWire.currY}`}
                    fill="none"
                    stroke={(BUS_STYLES[draftWire.bus] || BUS_STYLES.I2C).stroke}
                    strokeWidth={2.5}
                    strokeDasharray="5 4"
                  />
                )}
              </svg>

              {/* HARDWARE MODULE NODE CARDS */}
              {nodes.map((node) => {
                const mod = MODULE_LIBRARY[node.moduleId];
                if (!mod) return null;
                const status = erc.nodeStatus[node.id] || 'ok';
                const isSelected = selectedNodeId === node.id;

                const orderedPorts = getOrderedPortsForNode(node, mod);
                const leftPorts = orderedPorts.filter((p) => getEffectivePortSide(node, p) === 'left');
                const rightPorts = orderedPorts.filter((p) => getEffectivePortSide(node, p) === 'right');
                const gndMeta = GROUND_DOMAINS[node.groundDomain || 'GND_SYS'] || GROUND_DOMAINS.GND_SYS;

                const borderClass =
                  status === 'error'
                    ? 'border-rose-500 shadow-lg shadow-rose-950/60'
                    : status === 'warn'
                    ? 'border-amber-400/90 shadow-lg shadow-amber-950/40'
                    : 'border-emerald-500/80 shadow-lg shadow-emerald-950/30';

                return (
                  <div
                    key={node.id}
                    ref={(el) => {
                      if (el) nodeCardRefs.current.set(node.id, el);
                      else nodeCardRefs.current.delete(node.id);
                    }}
                    style={{
                      position: 'absolute',
                      left: `${node.x}px`,
                      top: `${node.y}px`,
                      width: '276px',
                      zIndex: isSelected ? 15 : 10,
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedNodeId(node.id);
                      setSelectedEdgeId(null);
                    }}
                    className={`rounded-xl bg-slate-900/95 border-2 transition-shadow ${borderClass} ${
                      isSelected ? 'ring-2 ring-white/40' : ''
                    }`}
                  >
                    {/* Card Header */}
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedNodeId(node.id);
                        setSelectedEdgeId(null);
                        setDragState({
                          type: 'node',
                          nodeId: node.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: node.x,
                          origY: node.y,
                        });
                      }}
                      className="px-3 py-2 border-b border-slate-800 bg-slate-950/80 rounded-t-[10px] cursor-move"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[10px] font-mono text-slate-400">{node.id}</span>
                        <div className="flex items-center gap-1">
                          {node.i2cAddr && (
                            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30">
                              {node.i2cAddr}
                            </span>
                          )}
                          <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded border ${gndMeta.badge}`}>
                            {node.groundDomain || 'GND_SYS'}
                          </span>
                        </div>
                      </div>
                      <div className="text-xs font-bold text-white mt-0.5 truncate">{mod.name}</div>
                      {node.variant && HOST_VARIANTS[node.variant] && (
                        <div className="text-[10px] font-mono text-emerald-300 mt-0.5 truncate">
                          extends: {HOST_VARIANTS[node.variant].name}
                        </div>
                      )}
                    </div>

                    {/* Isolation Barrier Callout */}
                    {mod.isolatedBarrier && (
                      <div className="px-3 py-1 bg-purple-950/60 border-b border-purple-500/30 flex items-center justify-between text-[10px] text-purple-200 font-mono">
                        <span>&larr; PRI (SIDE 1)</span>
                        <span className="flex items-center gap-1 text-purple-300 font-semibold">
                          <Shield className="w-3 h-3" /> 2.5kV
                        </span>
                        <span>ISO (SIDE 2) &rarr;</span>
                      </div>
                    )}

                    {/* Port Columns with Vertical Dashed Barrier Divider on Isolated Blocks */}
                    <div className="py-2.5 grid grid-cols-2 gap-2 relative">
                      {mod.isolatedBarrier && (
                        <div
                          className="absolute inset-y-1 left-1/2 -translate-x-1/2 border-l border-dashed border-purple-400/40 pointer-events-none"
                          title="Galvanic Isolation Barrier"
                        />
                      )}

                      {/* LEFT PORTS */}
                      <div className="space-y-2">
                        {leftPorts.map((p) => {
                          const bStyle = BUS_STYLES[p.bus] || BUS_STYLES.I2C;
                          const dotKey = `${node.id}:${p.id}`;
                          const hasHiddenWire = hiddenConnectedPorts.has(dotKey);
                          return (
                            <div key={p.id} className="relative flex items-center pl-3 pr-1 min-h-[22px]">
                              <button
                                ref={(el) => {
                                  if (el) portDotRefs.current.set(dotKey, el);
                                  else portDotRefs.current.delete(dotKey);
                                }}
                                onPointerDown={(e) => startPortWire(e, node.id, p)}
                                onPointerUp={(e) => completePortWire(e, node.id, p)}
                                title={`${p.label} (${p.bus})${
                                  hasHiddenWire ? ' — connected (wire layer hidden)' : ' — drag to wire'
                                }`}
                                className={`w-3.5 h-3.5 rounded-full border-2 ${bStyle.dot} ${
                                  hasHiddenWire ? 'ring-2 ring-amber-300/80 ring-offset-1 ring-offset-slate-950' : ''
                                } absolute left-0 -translate-x-1/2 hover:scale-125 transition-transform cursor-crosshair z-20`}
                              />
                              <div className="truncate">
                                <div className="text-[11px] font-mono text-slate-200 leading-tight truncate">
                                  {p.label}
                                </div>
                                <div className="text-[9px] text-slate-400 font-mono">
                                  {p.bus}
                                  {p.domainGroup === 'sec' ? ' · ISO' : ''}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* RIGHT PORTS */}
                      <div className="space-y-2">
                        {rightPorts.map((p) => {
                          const bStyle = BUS_STYLES[p.bus] || BUS_STYLES.I2C;
                          const dotKey = `${node.id}:${p.id}`;
                          const hasHiddenWire = hiddenConnectedPorts.has(dotKey);
                          return (
                            <div
                              key={p.id}
                              className="relative flex items-center justify-end pr-3 pl-1 min-h-[22px] text-right"
                            >
                              <div className="truncate">
                                <div className="text-[11px] font-mono text-slate-200 leading-tight truncate">
                                  {p.label}
                                </div>
                                <div className="text-[9px] text-slate-400 font-mono">
                                  {p.bus}
                                  {p.domainGroup === 'sec' ? ' · ISO' : ''}
                                </div>
                              </div>
                              <button
                                ref={(el) => {
                                  if (el) portDotRefs.current.set(dotKey, el);
                                  else portDotRefs.current.delete(dotKey);
                                }}
                                onPointerDown={(e) => startPortWire(e, node.id, p)}
                                onPointerUp={(e) => completePortWire(e, node.id, p)}
                                title={`${p.label} (${p.bus})${
                                  hasHiddenWire ? ' — connected (wire layer hidden)' : ' — drag to wire'
                                }`}
                                className={`w-3.5 h-3.5 rounded-full border-2 ${bStyle.dot} ${
                                  hasHiddenWire ? 'ring-2 ring-amber-300/80 ring-offset-1 ring-offset-slate-950' : ''
                                } absolute right-0 translate-x-1/2 hover:scale-125 transition-transform cursor-crosshair z-20`}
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
          </div>

          {/* COLLAPSIBLE BOTTOM ARTIFACT DRAWER */}
          {drawerOpen && (
            <div className="h-64 bg-slate-900 border-t border-slate-800 flex flex-col shrink-0 z-20">
              <div className="px-4 py-1.5 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
                <div className="flex items-center gap-1.5">
                  {[
                    { id: 'yaml', label: 'sheet.yaml' },
                    { id: 'bom', label: 'bom.csv' },
                    { id: 'dts', label: 'overlay.dts (Linux DTO)' },
                    { id: 'py', label: 'bringup_test.py' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setDrawerTab(t.id)}
                      className={`px-2.5 py-1 rounded text-xs font-mono ${
                        drawerTab === t.id
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                >
                  Hide <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
              <pre className="flex-1 overflow-auto p-3 text-xs font-mono text-slate-200 bg-slate-950 leading-relaxed select-text">
                {artifacts[drawerTab]}
              </pre>
            </div>
          )}
        </main>

        {/* RIGHT SIDEBAR: CONTEXT INSPECTOR, PIN DRAG-REORDER, RELATED SWAP & ERC */}
        {rightCollapsed ? (
          <aside className="w-10 bg-slate-900/90 border-l border-slate-800 flex flex-col items-center py-2.5 gap-2.5 shrink-0">
            <button
              onClick={() => setRightCollapsed(false)}
              className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
              title="Expand Inspector Sidebar"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setInspectorTab('config');
                setRightCollapsed(false);
              }}
              className={`p-1.5 rounded-md border ${
                inspectorTab === 'config'
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
              title="Open Config Tab"
            >
              <Sliders className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setInspectorTab('related');
                setRightCollapsed(false);
              }}
              className={`p-1.5 rounded-md border ${
                inspectorTab === 'related'
                  ? 'bg-sky-500/20 border-sky-400/40 text-sky-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
              title="Open Related Blocks Tab"
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setInspectorTab('erc');
                setRightCollapsed(false);
              }}
              className={`p-1.5 rounded-md border ${
                erc.errors.length > 0
                  ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                  : inspectorTab === 'erc'
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
              title={`Open ERC Tab (${erc.errors.length} errors)`}
            >
              <Activity className="w-3.5 h-3.5" />
            </button>
          </aside>
        ) : (
          <aside
            style={{ width: `${rightWidth}px` }}
            className="bg-slate-900/90 border-l border-slate-800 flex flex-col shrink-0 relative"
          >
            {/* Draggable left resize handle */}
            <div
              onPointerDown={(e) => {
                e.preventDefault();
                setDragState({
                  type: 'resize-right',
                  startX: e.clientX,
                  origWidth: rightWidth,
                });
              }}
              className="absolute top-0 left-0 w-1.5 h-full cursor-col-resize hover:bg-emerald-400/40 transition-colors z-30"
              title="Drag to resize Inspector panel"
            />

            <div className="flex items-center border-b border-slate-800 bg-slate-950/60 text-xs font-medium">
              <div className="flex-1 grid grid-cols-3">
                <button
                  onClick={() => setInspectorTab('config')}
                  className={`py-2.5 border-b-2 flex items-center justify-center gap-1.5 ${
                    inspectorTab === 'config'
                      ? 'border-emerald-400 text-emerald-300'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  Config
                </button>
                <button
                  onClick={() => setInspectorTab('related')}
                  className={`py-2.5 border-b-2 flex items-center justify-center gap-1.5 ${
                    inspectorTab === 'related'
                      ? 'border-sky-400 text-sky-300'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Related
                </button>
                <button
                  onClick={() => setInspectorTab('erc')}
                  className={`py-2.5 border-b-2 flex items-center justify-center gap-1.5 ${
                    inspectorTab === 'erc'
                      ? 'border-rose-400 text-rose-300'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" />
                  ERC ({erc.errors.length})
                </button>
              </div>
              <button
                onClick={() => setRightCollapsed(true)}
                className="p-1.5 mr-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 shrink-0"
                title="Shrink Inspector sidebar"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
              {/* TAB 1: NODE OR WIRE CONFIGURATION */}
              {inspectorTab === 'config' && (
                <>
                  {selectedEdge ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                          Selected Wire / Net Joint
                        </span>
                        <button
                          onClick={() => {
                            setEdges((prev) => prev.filter((e) => e.id !== selectedEdge.id));
                            setSelectedEdgeId(null);
                          }}
                          className="px-2 py-1 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 flex items-center gap-1 text-[11px]"
                        >
                          <Trash2 className="w-3 h-3" /> Delete Wire
                        </button>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 font-mono text-[11px] space-y-1">
                        <div>From: {selectedEdge.sourceNodeId}.{selectedEdge.sourcePortId}</div>
                        <div>To: {selectedEdge.targetNodeId}.{selectedEdge.targetPortId}</div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-slate-300 font-medium">
                          Cross-Domain Joint / Net-Tie Mode
                        </label>
                        <select
                          value={selectedEdge.jointType || 'none'}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEdges((prev) =>
                              prev.map((ed) => (ed.id === selectedEdge.id ? { ...ed, jointType: val } : ed))
                            );
                          }}
                          className="w-full bg-slate-950 border border-slate-700 rounded-md px-2.5 py-1.5 text-xs text-slate-100"
                        >
                          {Object.entries(JOINT_TYPES).map(([k, j]) => (
                            <option key={k} value={k}>
                              {j.label}
                            </option>
                          ))}
                        </select>
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          Setting a Ferrite Bead, RC Bleed, or 0Ω Star Jumper marks a cross-domain ground tie as an intentional EMC/debug joint (Amber Advisory) rather than an accidental isolation short.
                        </p>
                      </div>
                    </div>
                  ) : selectedNode && selectedMod ? (
                    <div className="space-y-2.5">
                      {/* Block Title Bar + Collapse/Expand All Sections */}
                      <div className="flex items-start justify-between gap-2 pb-1">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{selectedMod.name}</div>
                          <div className="text-[11px] font-mono text-slate-400 flex items-center gap-2">
                            <span>
                              {selectedNode.id} · v{selectedMod.version}
                            </span>
                            <button
                              onClick={() => {
                                const anyOpen = Object.values(collapsedSections).some((v) => !v);
                                setCollapsedSections({
                                  overview: anyOpen,
                                  addressing: anyOpen,
                                  pins: anyOpen,
                                  docs: anyOpen,
                                });
                              }}
                              className="text-[10px] text-sky-400 hover:text-sky-300 underline"
                            >
                              {Object.values(collapsedSections).some((v) => !v)
                                ? 'Collapse all'
                                : 'Expand all'}
                            </button>
                          </div>
                        </div>
                        <button
                          onClick={() => deleteSelectedNode(selectedNode.id)}
                          className="p-1.5 rounded bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 shrink-0"
                          title="Remove block"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* COLLAPSIBLE SECTION 1: OVERVIEW & BOARD VARIANT */}
                      <div className="rounded-lg border border-slate-800 bg-slate-950/60 overflow-hidden">
                        <button
                          onClick={() => toggleConfigSection('overview')}
                          className="w-full px-3 py-2 flex items-center justify-between bg-slate-950/90 hover:bg-slate-900/90 text-left"
                        >
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                            Overview {selectedNode.moduleId === 'rpi_40pin_host' ? '& Variant' : ''}
                          </span>
                          {collapsedSections.overview ? (
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                          )}
                        </button>
                        {!collapsedSections.overview && (
                          <div className="p-3 border-t border-slate-800/80 space-y-2.5">
                            <p className="text-slate-300 leading-relaxed">{selectedMod.description}</p>
                            {selectedNode.moduleId === 'rpi_40pin_host' && (
                              <div className="space-y-1.5 pt-1">
                                <label className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                                  Board Variant (YAML extends)
                                </label>
                                <select
                                  value={selectedNode.variant || 'rpi_3b_plus'}
                                  onChange={(e) =>
                                    setNodes((prev) =>
                                      prev.map((n) =>
                                        n.id === selectedNode.id ? { ...n, variant: e.target.value } : n
                                      )
                                    )
                                  }
                                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs"
                                >
                                  {Object.values(HOST_VARIANTS).map((hv) => (
                                    <option key={hv.id} value={hv.id}>
                                      {hv.name} (3.3V max {hv.max3v3Ma}mA)
                                    </option>
                                  ))}
                                </select>
                                <div className="text-[11px] text-slate-400">
                                  {HOST_VARIANTS[selectedNode.variant || 'rpi_3b_plus']?.notes}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* COLLAPSIBLE SECTION 2: GROUND DOMAIN & PREDEFINED I2C ADDRESSES */}
                      <div className="rounded-lg border border-slate-800 bg-slate-950/60 overflow-hidden">
                        <button
                          onClick={() => toggleConfigSection('addressing')}
                          className="w-full px-3 py-2 flex items-center justify-between bg-slate-950/90 hover:bg-slate-900/90 text-left"
                        >
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                            Ground &amp; Bus Addressing
                          </span>
                          <div className="flex items-center gap-1.5">
                            {selectedNode.i2cAddr && (
                              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30">
                                {selectedNode.i2cAddr}
                              </span>
                            )}
                            {collapsedSections.addressing ? (
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                            )}
                          </div>
                        </button>
                        {!collapsedSections.addressing && (
                          <div className="p-3 border-t border-slate-800/80 space-y-3">
                            <div className="space-y-1.5">
                              <label className="block text-slate-300 font-medium">Ground Domain</label>
                              <select
                                value={selectedNode.groundDomain || 'GND_SYS'}
                                onChange={(e) =>
                                  setNodes((prev) =>
                                    prev.map((n) =>
                                      n.id === selectedNode.id
                                        ? { ...n, groundDomain: e.target.value }
                                        : n
                                    )
                                  )
                                }
                                className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 text-xs"
                              >
                                {Object.entries(GROUND_DOMAINS).map(([gk, gv]) => (
                                  <option key={gk} value={gk}>
                                    {gv.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {selectedMod.defaultI2cAddr && (
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                  <label className="block text-slate-300 font-medium">
                                    Valid I2C Slave Address
                                  </label>
                                  {selectedMod.validI2cAddrs && (
                                    <span className="text-[10px] font-mono text-slate-400">
                                      {selectedMod.validI2cAddrs.length} valid
                                    </span>
                                  )}
                                </div>

                                {Array.isArray(selectedMod.validI2cAddrs) &&
                                selectedMod.validI2cAddrs.length > 0 ? (
                                  <>
                                    <select
                                      value={selectedNode.i2cAddr || selectedMod.defaultI2cAddr}
                                      onChange={(e) =>
                                        setNodes((prev) =>
                                          prev.map((n) =>
                                            n.id === selectedNode.id
                                              ? { ...n, i2cAddr: e.target.value }
                                              : n
                                          )
                                        )
                                      }
                                      className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 text-xs font-mono text-sky-200 focus:outline-none focus:border-sky-400"
                                    >
                                      {selectedMod.validI2cAddrs.map((addr) => {
                                        const usedByOther = nodes.find(
                                          (other) =>
                                            other.id !== selectedNode.id &&
                                            other.i2cAddr?.toLowerCase() === addr.toLowerCase()
                                        );
                                        return (
                                          <option key={addr} value={addr}>
                                            {addr}
                                            {addr === selectedMod.defaultI2cAddr ? ' (default)' : ''}
                                            {usedByOther ? ` — used by ${usedByOther.id}` : ''}
                                          </option>
                                        );
                                      })}
                                    </select>
                                    {/* Quick-pick address chips */}
                                    <div className="flex flex-wrap gap-1 pt-0.5">
                                      {selectedMod.validI2cAddrs.map((addr) => {
                                        const isCurrent =
                                          (selectedNode.i2cAddr || '').toLowerCase() ===
                                          addr.toLowerCase();
                                        const usedByOther = nodes.some(
                                          (other) =>
                                            other.id !== selectedNode.id &&
                                            other.i2cAddr?.toLowerCase() === addr.toLowerCase()
                                        );
                                        return (
                                          <button
                                            key={addr}
                                            onClick={() =>
                                              setNodes((prev) =>
                                                prev.map((n) =>
                                                  n.id === selectedNode.id
                                                    ? { ...n, i2cAddr: addr }
                                                    : n
                                                )
                                              )
                                            }
                                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition ${
                                              isCurrent
                                                ? 'bg-sky-500/25 border-sky-400 text-sky-200 font-semibold'
                                                : usedByOther
                                                ? 'bg-amber-500/10 border-amber-500/30 text-amber-300/80 hover:border-amber-400'
                                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                                            }`}
                                            title={
                                              usedByOther
                                                ? `${addr} is also assigned to another block on this sheet`
                                                : `Select hardware address ${addr}`
                                            }
                                          >
                                            {addr}
                                          </button>
                                        );
                                      })}
                                    </div>
                                    {selectedMod.i2cStrapHint && (
                                      <div className="text-[10px] text-slate-400">
                                        {selectedMod.i2cStrapHint}
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <input
                                    type="text"
                                    value={selectedNode.i2cAddr || ''}
                                    onChange={(e) =>
                                      setNodes((prev) =>
                                        prev.map((n) =>
                                          n.id === selectedNode.id
                                            ? { ...n, i2cAddr: e.target.value.trim() }
                                            : n
                                        )
                                      )
                                    }
                                    className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 text-xs font-mono"
                                  />
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* COLLAPSIBLE SECTION 3: DRAG-TO-REORDER PIN POSITION & SIDE PLACEMENT */}
                      <div className="rounded-lg border border-slate-800 bg-slate-950/60 overflow-hidden">
                        <button
                          onClick={() => toggleConfigSection('pins')}
                          className="w-full px-3 py-2 flex items-center justify-between bg-slate-950/90 hover:bg-slate-900/90 text-left"
                        >
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                            Pin Order &amp; Side Layout ({selectedMod.ports.length})
                          </span>
                          {collapsedSections.pins ? (
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                          )}
                        </button>

                        {!collapsedSections.pins && (
                          <div className="p-2.5 border-t border-slate-800/80 space-y-2.5">
                            <div className="flex items-center justify-between text-[10px] text-slate-400">
                              <span>Drag rows to reorder or move between sides</span>
                              {((selectedNode.portSides &&
                                Object.keys(selectedNode.portSides).length > 0) ||
                                (selectedNode.portOrder && selectedNode.portOrder.length > 0)) && (
                                <button
                                  onClick={() => resetNodePortSides(selectedNode.id)}
                                  className="text-amber-300 hover:text-amber-200 flex items-center gap-1 font-medium"
                                  title="Reset pin order and sides to module default"
                                >
                                  <RotateCcw className="w-3 h-3" /> Reset
                                </button>
                              )}
                            </div>

                            {(['left', 'right']).map((sideKey) => {
                              const ordered = getOrderedPortsForNode(selectedNode, selectedMod);
                              const sidePorts = ordered.filter(
                                (p) => getEffectivePortSide(selectedNode, p) === sideKey
                              );
                              const isDropEmptyZone =
                                dropPinTarget?.side === sideKey &&
                                dropPinTarget?.index === sidePorts.length;

                              return (
                                <div key={sideKey} className="space-y-1">
                                  <div className="flex items-center justify-between px-1">
                                    <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                                      {sideKey === 'left' ? '← Left Edge Pins' : 'Right Edge Pins →'} (
                                      {sidePorts.length})
                                    </span>
                                  </div>

                                  <div
                                    onDragOver={(e) => {
                                      e.preventDefault();
                                      if (sidePorts.length === 0) {
                                        setDropPinTarget({ side: sideKey, index: 0 });
                                      }
                                    }}
                                    onDrop={(e) => {
                                      e.preventDefault();
                                      const pid = dragPinId || e.dataTransfer.getData('text/plain');
                                      if (pid) {
                                        const idx =
                                          dropPinTarget?.side === sideKey
                                            ? dropPinTarget.index
                                            : sidePorts.length;
                                        moveNodePortToPosition(selectedNode.id, pid, sideKey, idx);
                                      }
                                      setDragPinId(null);
                                      setDropPinTarget(null);
                                    }}
                                    className={`rounded-md bg-slate-900/90 border divide-y divide-slate-800/80 ${
                                      dropPinTarget?.side === sideKey
                                        ? 'border-emerald-500/60'
                                        : 'border-slate-800'
                                    }`}
                                  >
                                    {sidePorts.length === 0 ? (
                                      <div className="px-2.5 py-2 text-[10px] text-slate-500 italic text-center">
                                        Drop a pin here to place on {sideKey} edge
                                      </div>
                                    ) : (
                                      sidePorts.map((p, idx) => {
                                        const isDraggingThis = dragPinId === p.id;
                                        const showDropLineAbove =
                                          dropPinTarget?.side === sideKey &&
                                          dropPinTarget?.index === idx;

                                        return (
                                          <div
                                            key={p.id}
                                            draggable
                                            onDragStart={(e) => {
                                              setDragPinId(p.id);
                                              e.dataTransfer.effectAllowed = 'move';
                                              e.dataTransfer.setData('text/plain', p.id);
                                            }}
                                            onDragOver={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              const rect = e.currentTarget.getBoundingClientRect();
                                              const after = e.clientY > rect.top + rect.height / 2;
                                              setDropPinTarget({
                                                side: sideKey,
                                                index: after ? idx + 1 : idx,
                                              });
                                            }}
                                            onDrop={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              const pid =
                                                dragPinId || e.dataTransfer.getData('text/plain');
                                              if (pid) {
                                                const insertIdx =
                                                  dropPinTarget?.side === sideKey
                                                    ? dropPinTarget.index
                                                    : idx;
                                                moveNodePortToPosition(
                                                  selectedNode.id,
                                                  pid,
                                                  sideKey,
                                                  insertIdx
                                                );
                                              }
                                              setDragPinId(null);
                                              setDropPinTarget(null);
                                            }}
                                            onDragEnd={() => {
                                              setDragPinId(null);
                                              setDropPinTarget(null);
                                            }}
                                            className={`px-2 py-1.5 flex items-center justify-between gap-1.5 cursor-grab active:cursor-grabbing transition ${
                                              isDraggingThis ? 'opacity-40 bg-slate-800' : 'hover:bg-slate-800/50'
                                            } ${
                                              showDropLineAbove
                                                ? 'border-t-2 border-t-emerald-400'
                                                : ''
                                            }`}
                                          >
                                            <div className="flex items-center gap-1.5 min-w-0">
                                              <GripVertical className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                              <div className="min-w-0">
                                                <div className="text-[11px] font-mono text-slate-200 truncate">
                                                  {p.label}
                                                </div>
                                                <div className="text-[9px] font-mono text-slate-500">
                                                  {p.bus}
                                                  {p.domainGroup === 'sec' ? ' · ISO' : ''}
                                                </div>
                                              </div>
                                            </div>

                                            <div className="flex items-center gap-1 shrink-0">
                                              <button
                                                onClick={() =>
                                                  idx > 0 &&
                                                  moveNodePortToPosition(
                                                    selectedNode.id,
                                                    p.id,
                                                    sideKey,
                                                    idx - 1
                                                  )
                                                }
                                                disabled={idx === 0}
                                                className="p-0.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-300"
                                                title="Move pin up"
                                              >
                                                <ChevronUp className="w-3 h-3" />
                                              </button>
                                              <button
                                                onClick={() =>
                                                  idx < sidePorts.length - 1 &&
                                                  moveNodePortToPosition(
                                                    selectedNode.id,
                                                    p.id,
                                                    sideKey,
                                                    idx + 1
                                                  )
                                                }
                                                disabled={idx === sidePorts.length - 1}
                                                className="p-0.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-300"
                                                title="Move pin down"
                                              >
                                                <ChevronDown className="w-3 h-3" />
                                              </button>
                                              <button
                                                onClick={() => flipNodePortSide(selectedNode.id, p)}
                                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono border flex items-center gap-1 transition ${
                                                  sideKey === 'left'
                                                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:border-sky-400'
                                                    : 'bg-purple-500/15 border-purple-500/40 text-purple-200 hover:border-purple-300'
                                                }`}
                                                title="Flip pin to opposite side"
                                              >
                                                <ArrowLeftRight className="w-2.5 h-2.5" />
                                                {sideKey === 'left' ? 'L' : 'R'}
                                              </button>
                                            </div>
                                          </div>
                                        );
                                      })
                                    )}
                                    {isDropEmptyZone && sidePorts.length > 0 && (
                                      <div className="h-1 bg-emerald-400/80" />
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* COLLAPSIBLE SECTION 4: DATASHEETS & DOCUMENTATION */}
                      <div className="rounded-lg border border-slate-800 bg-slate-950/60 overflow-hidden">
                        <button
                          onClick={() => toggleConfigSection('docs')}
                          className="w-full px-3 py-2 flex items-center justify-between bg-slate-950/90 hover:bg-slate-900/90 text-left"
                        >
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                            Datasheets &amp; Docs ({selectedMod.docs.length})
                          </span>
                          {collapsedSections.docs ? (
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                          )}
                        </button>
                        {!collapsedSections.docs && (
                          <div className="p-2.5 border-t border-slate-800/80 space-y-1.5">
                            {selectedMod.docs.map((doc, idx) => (
                              <a
                                key={idx}
                                href={doc.url}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center justify-between p-2 rounded bg-slate-900 border border-slate-800 hover:border-sky-500/50 text-sky-300"
                              >
                                <span className="truncate">{doc.title}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-lg bg-slate-950/60 border border-slate-800 text-slate-400 text-center">
                      Click any hardware block or wire on the canvas to configure parameters, drag pins to reorder, or set EMC ground joints.
                    </div>
                  )}
                </>
              )}

              {/* TAB 2: RELATED BLOCKS & IN-PLACE SWAP */}
              {inspectorTab === 'related' && (
                <div className="space-y-3">
                  {selectedNode && selectedMod ? (
                    <>
                      <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
                        <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                          Inspecting Block
                        </div>
                        <div className="text-xs font-bold text-white mt-0.5">{selectedMod.name}</div>
                        <div className="text-[11px] text-slate-400 mt-1">
                          Swap compatible alternatives in-place while preserving matching wire connections.
                        </div>
                      </div>

                      {Array.isArray(selectedMod.related) && selectedMod.related.length > 0 ? (
                        <div className="space-y-2">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                            Related Alternatives ({selectedMod.related.length})
                          </div>
                          {selectedMod.related.map((relId) => {
                            const relMod = MODULE_LIBRARY[relId];
                            if (!relMod) return null;
                            return (
                              <div
                                key={relId}
                                className="p-3 rounded-lg bg-slate-950/90 border border-slate-800 hover:border-sky-500/40 space-y-2"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="text-xs font-semibold text-slate-100">
                                      {relMod.name}
                                    </div>
                                    <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                                      <span>{relMod.category}</span>
                                      {relMod.isolatedBarrier && (
                                        <span className="px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-mono">
                                          2.5kV ISO
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <p className="text-[11px] text-slate-400 leading-relaxed">
                                  {relMod.description}
                                </p>
                                <div className="flex items-center gap-2 pt-1">
                                  <button
                                    onClick={() => swapNodeModule(selectedNode.id, relId)}
                                    className="flex-1 px-2.5 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 font-medium flex items-center justify-center gap-1.5 transition"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                    Swap on Canvas
                                  </button>
                                  <button
                                    onClick={() => addModuleToCanvas(relId)}
                                    className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium flex items-center gap-1"
                                    title="Add alongside current block"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    Add
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-4 rounded-lg bg-slate-950/60 border border-slate-800 text-slate-400 text-center space-y-1">
                          <div>No direct drop-in alternatives defined for this block yet.</div>
                          <div className="text-[11px] text-slate-500">
                            Try selecting the Isolated I2C Mux or DS2482 Bridge to test in-place swapping.
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="p-4 rounded-lg bg-slate-950/60 border border-slate-800 text-slate-400 text-center">
                      Select a block on the canvas to view related alternatives and drop-in upgrades.
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: ELECTRICAL RULE CHECKS & GALVANIC ISOLATION AUDIT */}
              {inspectorTab === 'erc' && (
                <div className="space-y-3">
                  {/* Galvanic Isolation Barriers Summary */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5" />
                      Galvanic Isolation Barriers ({erc.isolationBarriers.length})
                    </div>
                    {erc.isolationBarriers.length === 0 ? (
                      <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800 text-slate-400 text-[11px]">
                        No isolation barrier blocks placed on this sheet.
                      </div>
                    ) : (
                      erc.isolationBarriers.map((bar) => (
                        <button
                          key={bar.nodeId}
                          onClick={() => {
                            setSelectedNodeId(bar.nodeId);
                            setSelectedEdgeId(null);
                          }}
                          className={`w-full text-left p-2.5 rounded-lg border flex items-center justify-between gap-2 transition ${
                            bar.intact
                              ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200 hover:border-emerald-400/60'
                              : 'bg-rose-950/40 border-rose-500/50 text-rose-200 hover:border-rose-400'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-[11px] font-semibold truncate">
                              {bar.nodeId} · {bar.name}
                            </div>
                            <div className="text-[10px] opacity-80">
                              {bar.intact
                                ? 'Primary & Secondary domains isolated'
                                : 'BREACHED — external copper bridge detected'}
                            </div>
                          </div>
                          {bar.intact ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                          )}
                        </button>
                      ))
                    )}
                  </div>

                  {/* Intentional Cross-Domain Joints (Advisories) */}
                  {erc.intentionalJoints.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                        <Anchor className="w-3.5 h-3.5" />
                        Intentional EMC / Ground Joints ({erc.intentionalJoints.length})
                      </div>
                      {erc.intentionalJoints.map((j) => (
                        <button
                          key={j.edgeId}
                          onClick={() => {
                            setSelectedEdgeId(j.edgeId);
                            setSelectedNodeId(null);
                            setInspectorTab('config');
                          }}
                          className="w-full text-left p-2.5 rounded-lg bg-amber-950/25 border border-amber-500/40 hover:border-amber-400 space-y-0.5 transition"
                        >
                          <div className="text-xs font-semibold text-amber-200">{j.label}</div>
                          <div className="text-[10px] font-mono text-amber-300/80">{j.domains}</div>
                          <div className="text-[10px] text-slate-400">{j.rating}</div>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Active ERC Errors */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                      ERC Violations ({erc.errors.length})
                    </div>

                    {erc.errors.length === 0 ? (
                      <div className="p-3.5 rounded-lg bg-emerald-950/25 border border-emerald-500/30 text-emerald-200 flex items-center gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                        <div>
                          <div className="font-semibold text-xs">All Checks Passed</div>
                          <div className="text-[11px] text-emerald-300/80">
                            No voltage mismatches, I2C collisions, missing inputs, or isolation breaches detected.
                          </div>
                        </div>
                      </div>
                    ) : (
                      erc.errors.map((err) => (
                        <button
                          key={err.id}
                          onClick={() => {
                            if (err.edgeId) {
                              setSelectedEdgeId(err.edgeId);
                              setSelectedNodeId(null);
                              setInspectorTab('config');
                            } else if (err.nodeId) {
                              setSelectedNodeId(err.nodeId);
                              setSelectedEdgeId(null);
                              setInspectorTab('config');
                            }
                          }}
                          className="w-full text-left p-2.5 rounded-lg bg-rose-950/35 border border-rose-500/45 hover:border-rose-400 space-y-1 transition"
                        >
                          <div className="text-xs font-semibold text-rose-200 flex items-start gap-1.5">
                            <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                            <span>{err.title}</span>
                          </div>
                          <div className="text-[11px] text-rose-200/80 leading-relaxed pl-5">
                            {err.detail}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}