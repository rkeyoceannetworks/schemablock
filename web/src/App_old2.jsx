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
  Cpu,
  Eye,
  EyeOff,
  ExternalLink,
  FileCode,
  GitBranch,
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
// 1. BUS, WIRE LAYER CATEGORIES, GROUND DOMAINS & JOINT STYLES
// ============================================================================

const BUS_STYLES = {
  POWER: {
    category: 'power',
    stroke: '#f43f5e',
    dot: 'bg-rose-500 border-rose-200',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  GROUND: {
    category: 'ground',
    stroke: '#94a3b8',
    dot: 'bg-slate-400 border-slate-100',
    badge: 'bg-slate-500/20 text-slate-200 border-slate-400/40',
  },
  I2C: {
    category: 'signal',
    stroke: '#38bdf8',
    dot: 'bg-sky-400 border-sky-100',
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  '1-WIRE': {
    category: 'signal',
    stroke: '#fbbf24',
    dot: 'bg-amber-400 border-amber-100',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  SPI: {
    category: 'signal',
    stroke: '#a78bfa',
    dot: 'bg-violet-400 border-violet-100',
    badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  },
  UART: {
    category: 'signal',
    stroke: '#34d399',
    dot: 'bg-emerald-400 border-emerald-100',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
};

const GROUND_DOMAINS = {
  GND_SYS: {
    label: 'GND_SYS (Host / Primary)',
    badge: 'bg-sky-500/15 text-sky-200 border-sky-500/40',
  },
  GND_ISO: {
    label: 'GND_ISO (Isolated Secondary)',
    badge: 'bg-purple-500/15 text-purple-200 border-purple-500/40',
  },
  GND_FIELD: {
    label: 'GND_FIELD (Field / Chassis)',
    badge: 'bg-amber-500/15 text-amber-200 border-amber-500/40',
  },
};

const JOINT_TYPES = {
  none: {
    label: 'Direct Wire (Hard Short)',
    rating: '0Ω direct copper net',
  },
  ferrite_bead: {
    label: 'Ferrite Bead EMI Tie',
    rating: '600Ω @ 100MHz, DC 0.1Ω',
  },
  zero_ohm_jumper: {
    label: '0Ω Debug / Star Jumper (DNP-able)',
    rating: '0603 0Ω link',
  },
  rc_snubber: {
    label: 'High-Voltage RC Bleed / EMI Tie',
    rating: '1MΩ || 4.7nF 2kV Y-Cap',
  },
  chassis_star_bond: {
    label: 'Single-Point Star Ground Standoff',
    rating: 'M3 plated mounting hole bond',
  },
};

// ============================================================================
// 2. HOST VARIANTS (`extends: base_40pin_header`) & BUILT-IN PROTOTYPE CATALOG
// ============================================================================

const HOST_VARIANTS = {
  rpi_3b_plus: {
    id: 'rpi_3b_plus',
    name: 'Raspberry Pi 3B+',
    extends: 'base_rpi_40pin_header',
    max3v3Ma: 500,
    uarts: 2,
    notes: 'Standard 40-pin BCM2837B0 host; 500mA 3.3V budget, I2C1 + UART0/1.',
  },
  rpi_zero_2w: {
    id: 'rpi_zero_2w',
    name: 'Raspberry Pi Zero 2W',
    extends: 'base_rpi_40pin_header',
    max3v3Ma: 250,
    uarts: 1,
    notes: 'Compact 40-pin host; tighter 250mA 3.3V regulator budget, single primary UART.',
  },
  nxp_frdm_imx93: {
    id: 'nxp_frdm_imx93',
    name: 'NXP FRDM i.MX93',
    extends: 'base_rpi_40pin_header',
    max3v3Ma: 600,
    uarts: 4,
    notes: '40-pin Pi-compatible header with LPI2C, LPSPI, and expanded CAN/UART muxing.',
  },
};

const MODULE_LIBRARY = {
  rpi_40pin_host: {
    id: 'rpi_40pin_host',
    name: '40-Pin Linux Host Header',
    category: 'Compute Host',
    version: '1.2.0',
    inRepoYaml: true,
    defaultGround: 'GND_SYS',
    tags: ['host', '40-pin', 'i2c', 'spi', 'uart', 'raspberry-pi', 'imx93'],
    description:
      'Base 40-pin SBC header supporting YAML inheritance (`extends`) for RPi 3B+, RPi Zero 2W, and NXP FRDM i.MX93.',
    docs: [
      { title: 'RPi 40-Pin GPIO Spec', url: 'https://www.raspberrypi.com/documentation/computers/raspberry-pi.html' },
      { title: 'FRDM-IMX93 User Guide', url: 'https://www.nxp.com/design/design-center/development-boards-and-designs/FRDM-IMX93' },
    ],
    bom: [
      { ref: 'J1', mpn: 'PPTC202LFBN-RC', mfg: 'Sullins', desc: '2x20 Female Header 2.54mm', cost: 1.45, supplier: 'DigiKey' },
    ],
    related: [],
    ports: [
      { id: 'pwr_5v_out', label: '5V_RAIL', side: 'right', dir: 'out', bus: 'POWER', voltage: 5.0, currentMa: -1500, domainGroup: 'pri' },
      { id: 'pwr_3v3_out', label: '3V3_SYS', side: 'right', dir: 'out', bus: 'POWER', voltage: 3.3, currentMa: -500, domainGroup: 'pri' },
      { id: 'gnd_sys_out', label: 'GND_SYS', side: 'right', dir: 'out', bus: 'GROUND', voltage: 0, domainGroup: 'pri' },
      { id: 'i2c1_out', label: 'I2C1 (SDA/SCL)', side: 'right', dir: 'out', bus: 'I2C', voltage: 3.3, domainGroup: 'pri' },
      { id: 'uart_aux_out', label: 'UART2_AUX', side: 'right', dir: 'out', bus: 'UART', voltage: 3.3, requiresUarts: 2, domainGroup: 'pri' },
    ],
  },

  buck_5v_to_3v3: {
    id: 'buck_5v_to_3v3',
    name: 'TPS62162 3.3V Buck Regulator',
    category: 'Power',
    version: '1.0.0',
    defaultGround: 'GND_SYS',
    tags: ['power', 'buck', 'regulator', '3.3v', '5v'],
    description: 'High-efficiency synchronous step-down converter (5V in -> 3.3V @ 1A out).',
    docs: [
      { title: 'TI TPS62162 Datasheet', url: 'https://www.ti.com/product/TPS62162' },
    ],
    bom: [
      { ref: 'U_REG', mpn: 'TPS62162DSGR', mfg: 'Texas Instruments', desc: '1A Step-Down Converter WSON-8', cost: 1.18, supplier: 'Mouser' },
      { ref: 'L1', mpn: 'XFL3012-222MEB', mfg: 'Coilcraft', desc: '2.2uH Shielded Power Inductor', cost: 0.92, supplier: 'DigiKey' },
    ],
    related: ['iso_dcdc_5v_3v3'],
    ports: [
      { id: 'vin_5v', label: 'VIN_5V', side: 'left', dir: 'in', bus: 'POWER', voltage: 5.0, currentMa: 450, required: true, domainGroup: 'pri' },
      { id: 'gnd_in', label: 'GND_IN', side: 'left', dir: 'in', bus: 'GROUND', voltage: 0, required: true, domainGroup: 'pri' },
      { id: 'vout_3v3', label: 'VOUT_3V3 (1A)', side: 'right', dir: 'out', bus: 'POWER', voltage: 3.3, currentMa: -1000, domainGroup: 'pri' },
      { id: 'gnd_out', label: 'GND_PASS', side: 'right', dir: 'out', bus: 'GROUND', voltage: 0, domainGroup: 'pri' },
    ],
  },

  iso_dcdc_5v_3v3: {
    id: 'iso_dcdc_5v_3v3',
    name: 'Isolated DC-DC (5V -> 3.3V_ISO)',
    category: 'Power / Isolation',
    version: '1.1.0',
    isolatedBarrier: true,
    defaultGround: 'GND_ISO',
    tags: ['power', 'isolated', 'dc-dc', 'galvanic', '3.3v'],
    description: '2.5kVrms isolated DC-DC converter generating galvanic 3V3_ISO and separated GND_ISO.',
    docs: [
      { title: 'Murata NXE2S Datasheet', url: 'https://www.murata.com/' },
    ],
    bom: [
      { ref: 'PS1', mpn: 'RP-053.3S', mfg: 'RECOM Power', desc: '1W 5V to 3.3V Isolated DC/DC', cost: 4.35, supplier: 'DigiKey' },
    ],
    related: ['buck_5v_to_3v3', 'iso_i2c_mux'],
    ports: [
      { id: 'vin_pri_5v', label: 'PRI_5V', side: 'left', dir: 'in', bus: 'POWER', voltage: 5.0, currentMa: 280, required: true, domainGroup: 'pri' },
      { id: 'gnd_pri', label: 'PRI_GND', side: 'left', dir: 'in', bus: 'GROUND', voltage: 0, required: true, domainGroup: 'pri' },
      { id: 'vout_iso_3v3', label: '3V3_ISO (300mA)', side: 'right', dir: 'out', bus: 'POWER', voltage: 3.3, currentMa: -300, domainGroup: 'sec' },
      { id: 'gnd_iso_out', label: 'GND_ISO', side: 'right', dir: 'out', bus: 'GROUND', voltage: 0, domainGroup: 'sec' },
    ],
  },

  tca9548a_mux: {
    id: 'tca9548a_mux',
    name: 'TCA9548A 8-Ch I2C Mux (Non-Isolated)',
    category: 'Interface / Mux',
    version: '1.0.0',
    defaultGround: 'GND_SYS',
    defaultI2cAddr: '0x70',
    tags: ['i2c', 'mux', 'non-isolated', 'tca9548a'],
    description: 'Non-isolated I2C multiplexer sharing a single galvanic power and ground domain.',
    docs: [
      { title: 'TI TCA9548A Datasheet', url: 'https://www.ti.com/product/TCA9548A' },
    ],
    bom: [
      { ref: 'U_MUX', mpn: 'TCA9548APWR', mfg: 'Texas Instruments', desc: '8-Channel I2C Switch TSSOP-24', cost: 1.65, supplier: 'DigiKey' },
    ],
    related: ['iso_i2c_mux'],
    ports: [
      { id: 'pwr_in', label: 'VCC_3V3', side: 'left', dir: 'in', bus: 'POWER', voltage: 3.3, currentMa: 15, required: true, domainGroup: 'pri' },
      { id: 'gnd_in', label: 'GND', side: 'left', dir: 'in', bus: 'GROUND', voltage: 0, required: true, domainGroup: 'pri' },
      { id: 'i2c_up', label: 'I2C_IN', side: 'left', dir: 'in', bus: 'I2C', voltage: 3.3, required: true, domainGroup: 'pri' },
      { id: 'i2c_ch0', label: 'I2C_CH0', side: 'right', dir: 'out', bus: 'I2C', voltage: 3.3, domainGroup: 'pri' },
      { id: 'i2c_ch1', label: 'I2C_CH1', side: 'right', dir: 'out', bus: 'I2C', voltage: 3.3, domainGroup: 'pri' },
      { id: 'gnd_out', label: 'GND_THRU', side: 'right', dir: 'out', bus: 'GROUND', voltage: 0, domainGroup: 'pri' },
    ],
  },

  iso_i2c_mux: {
    id: 'iso_i2c_mux',
    name: 'ISO1540 + TCA9548A Isolated I2C Mux',
    category: 'Interface / Isolation',
    version: '1.3.0',
    isolatedBarrier: true,
    defaultGround: 'GND_ISO',
    defaultI2cAddr: '0x70',
    tags: ['i2c', 'mux', 'isolated', 'galvanic', 'iso1540'],
    description:
      '2.5kVrms bidirectional isolated I2C barrier + mux. Primary pins sit on the Left; Isolated Secondary pins (including VCC2_ISO and GND2_ISO) sit cleanly on the Right.',
    docs: [
      { title: 'TI ISO1540 Bidirectional I2C Isolator', url: 'https://www.ti.com/product/ISO1540' },
      { title: 'TI TCA9548A Datasheet', url: 'https://www.ti.com/product/TCA9548A' },
    ],
    bom: [
      { ref: 'U_ISO', mpn: 'ISO1540DR', mfg: 'Texas Instruments', desc: '2.5kVrms Bidirectional I2C Isolator SOIC-8', cost: 2.75, supplier: 'DigiKey' },
      { ref: 'U_MUX', mpn: 'TCA9548APWR', mfg: 'Texas Instruments', desc: '8-Channel I2C Switch TSSOP-24', cost: 1.65, supplier: 'DigiKey' },
    ],
    related: ['tca9548a_mux', 'iso_dcdc_5v_3v3', 'ground_joint_bridge'],
    ports: [
      // Left Side = 100% Primary (Non-Isolated Side 1)
      { id: 'pwr_in', label: 'VCC1_PRI (3.3V)', side: 'left', dir: 'in', bus: 'POWER', voltage: 3.3, currentMa: 12, required: true, domainGroup: 'pri' },
      { id: 'gnd_in', label: 'GND1_PRI', side: 'left', dir: 'in', bus: 'GROUND', voltage: 0, required: true, domainGroup: 'pri' },
      { id: 'i2c_up', label: 'I2C_PRI', side: 'left', dir: 'in', bus: 'I2C', voltage: 3.3, required: true, domainGroup: 'pri' },
      // Right Side = 100% Isolated Secondary (Side 2)
      { id: 'pwr_iso_in', label: 'VCC2_ISO (3.3V)', side: 'right', dir: 'in', bus: 'POWER', voltage: 3.3, currentMa: 25, required: true, domainGroup: 'sec' },
      { id: 'gnd_iso_in', label: 'GND2_ISO_IN', side: 'right', dir: 'in', bus: 'GROUND', voltage: 0, required: true, domainGroup: 'sec' },
      { id: 'i2c_ch0', label: 'ISO_I2C_CH0', side: 'right', dir: 'out', bus: 'I2C', voltage: 3.3, domainGroup: 'sec' },
      { id: 'i2c_ch1', label: 'ISO_I2C_CH1', side: 'right', dir: 'out', bus: 'I2C', voltage: 3.3, domainGroup: 'sec' },
      { id: 'gnd_iso_out', label: 'GND2_ISO_OUT', side: 'right', dir: 'out', bus: 'GROUND', voltage: 0, domainGroup: 'sec' },
    ],
  },

  ground_joint_bridge: {
    id: 'ground_joint_bridge',
    name: 'Ground Tie / EMI Joint (Ferrite / RC / 0Ω)',
    category: 'Ground / EMC',
    version: '1.0.0',
    isGroundJointBlock: true,
    defaultGround: 'GND_ISO',
    tags: ['ground', 'ferrite', 'joint', 'star-ground', 'emc', 'isolation'],
    description:
      'Explicit schematic net-tie / EMC bridge between GND_SYS and GND_ISO or GND_FIELD via ferrite bead, RC bleed, or 0Ω star jumper.',
    docs: [
      { title: 'KiCad Net-Tie & Isolated Ground App Note', url: 'https://docs.kicad.org/' },
    ],
    bom: [
      { ref: 'FB1', mpn: 'BLM18PG601SN1D', mfg: 'Murata', desc: '600Ω @ 100MHz Ferrite Bead / RC Pad', cost: 0.14, supplier: 'DigiKey' },
    ],
    related: ['iso_i2c_mux', 'iso_dcdc_5v_3v3'],
    ports: [
      { id: 'gnd_a', label: 'GND_SIDE_A', side: 'left', dir: 'in', bus: 'GROUND', voltage: 0, required: true, domainGroup: 'joint_a' },
      { id: 'gnd_b', label: 'GND_SIDE_B', side: 'right', dir: 'out', bus: 'GROUND', voltage: 0, required: true, domainGroup: 'joint_b' },
    ],
  },

  i2c_1wire_bridge: {
    id: 'i2c_1wire_bridge',
    name: 'DS2482-100 I2C-to-1-Wire Bridge',
    category: 'Interface / Bridge',
    version: '1.1.0',
    inRepoYaml: true,
    defaultGround: 'GND_SYS',
    defaultI2cAddr: '0x18',
    tags: ['i2c', '1-wire', 'ds2482', 'bridge', 'temperature'],
    description: 'Active pull-up 1-Wire master controlled over I2C (selectable 0x18–0x1B).',
    docs: [
      { title: 'Analog Devices DS2482-100 Datasheet', url: 'https://www.analog.com/en/products/ds2482-100.html' },
    ],
    bom: [
      { ref: 'U_OW', mpn: 'DS2482S-100+', mfg: 'Analog Devices', desc: 'Single-Channel 1-Wire Master SOIC-8', cost: 1.95, supplier: 'Mouser' },
    ],
    related: ['onewire_terminal', 'bme280_sensor'],
    ports: [
      { id: 'vcc_3v3', label: 'VCC_3V3', side: 'left', dir: 'in', bus: 'POWER', voltage: 3.3, currentMa: 10, required: true, domainGroup: 'pri' },
      { id: 'gnd_in', label: 'GND', side: 'left', dir: 'in', bus: 'GROUND', voltage: 0, required: true, domainGroup: 'pri' },
      { id: 'i2c_in', label: 'I2C_SLAVE', side: 'left', dir: 'in', bus: 'I2C', voltage: 3.3, required: true, domainGroup: 'pri' },
      { id: 'ow_out', label: '1W_BUS (DQ)', side: 'right', dir: 'out', bus: '1-WIRE', voltage: 3.3, domainGroup: 'pri' },
      { id: 'pwr_ow_out', label: '3V3_PROBE', side: 'right', dir: 'out', bus: 'POWER', voltage: 3.3, currentMa: 0, domainGroup: 'pri' },
      { id: 'gnd_ow_out', label: 'GND_PROBE', side: 'right', dir: 'out', bus: 'GROUND', voltage: 0, domainGroup: 'pri' },
    ],
  },

  onewire_terminal: {
    id: 'onewire_terminal',
    name: '1-Wire Probe Screw Terminal + ESD',
    category: 'Connectors / Field',
    version: '1.0.0',
    defaultGround: 'GND_FIELD',
    tags: ['1-wire', 'ds18b20', 'terminal', 'esd', 'field'],
    description: '3-pin 3.5mm terminal block with low-capacitance TVS ESD protection for DS18B20 probes.',
    docs: [
      { title: 'DS18B20 1-Wire Temp Sensor Datasheet', url: 'https://www.analog.com/en/products/ds18b20.html' },
    ],
    bom: [
      { ref: 'J_OW', mpn: '1757255', mfg: 'Phoenix Contact', desc: '3-Pos 3.5mm Terminal Block', cost: 1.12, supplier: 'DigiKey' },
      { ref: 'D_ESD', mpn: 'PESD1CAN,215', mfg: 'Nexperia', desc: 'Low-Cap Bidirectional ESD Diode', cost: 0.22, supplier: 'Mouser' },
    ],
    related: ['i2c_1wire_bridge'],
    ports: [
      { id: 'vdd_in', label: 'VDD_3V3', side: 'left', dir: 'in', bus: 'POWER', voltage: 3.3, currentMa: 5, required: true, domainGroup: 'pri' },
      { id: 'dq_in', label: '1W_DQ', side: 'left', dir: 'in', bus: '1-WIRE', voltage: 3.3, required: true, domainGroup: 'pri' },
      { id: 'gnd_in', label: 'GND_RET', side: 'left', dir: 'in', bus: 'GROUND', voltage: 0, required: true, domainGroup: 'pri' },
    ],
  },

  bme280_sensor: {
    id: 'bme280_sensor',
    name: 'BME280 Temp / Humidity / Pressure',
    category: 'Sensors',
    version: '1.0.2',
    defaultGround: 'GND_ISO',
    defaultI2cAddr: '0x76',
    tags: ['i2c', 'sensor', 'bme280', 'environmental'],
    description: 'Precision environmental I2C sensor (0x76 or 0x77).',
    docs: [
      { title: 'Bosch BME280 Datasheet', url: 'https://www.bosch-sensortec.com/products/environmental-sensors/humidity-sensors-bme280/' },
    ],
    bom: [
      { ref: 'U_ENV', mpn: 'BME280', mfg: 'Bosch Sensortec', desc: 'Digital Pressure/Humidity Sensor LGA-8', cost: 3.45, supplier: 'DigiKey' },
    ],
    related: ['i2c_1wire_bridge'],
    ports: [
      { id: 'vdd_3v3', label: 'VDD_3V3', side: 'left', dir: 'in', bus: 'POWER', voltage: 3.3, currentMa: 4, required: true, domainGroup: 'pri' },
      { id: 'gnd_in', label: 'GND', side: 'left', dir: 'in', bus: 'GROUND', voltage: 0, required: true, domainGroup: 'pri' },
      { id: 'i2c_in', label: 'I2C_SDA_SCL', side: 'left', dir: 'in', bus: 'I2C', voltage: 3.3, required: true, domainGroup: 'pri' },
    ],
  },
};

function getEffectivePortSide(node, port) {
  return node?.portSides?.[port.id] || port.side;
}

// ============================================================================
// 3. DEMO PRESETS (VALID, ISOLATED, BREACH, & INTENTIONAL GROUND JOINT)
// ============================================================================

const PRESETS = {
  rpi_1wire_carrier: {
    name: '1. RPi 1-Wire Carrier (Valid)',
    sheetId: 'rpi_1wire_carrier',
    nodes: [
      { id: 'n_host', moduleId: 'rpi_40pin_host', x: 50, y: 120, variant: 'rpi_3b_plus', groundDomain: 'GND_SYS' },
      { id: 'n_bridge', moduleId: 'i2c_1wire_bridge', x: 460, y: 130, i2cAddr: '0x18', groundDomain: 'GND_SYS' },
      { id: 'n_term', moduleId: 'onewire_terminal', x: 870, y: 145, groundDomain: 'GND_SYS' },
    ],
    edges: [
      { id: 'e1', sourceNodeId: 'n_host', sourcePortId: 'pwr_3v3_out', targetNodeId: 'n_bridge', targetPortId: 'vcc_3v3', jointType: 'none' },
      { id: 'e2', sourceNodeId: 'n_host', sourcePortId: 'gnd_sys_out', targetNodeId: 'n_bridge', targetPortId: 'gnd_in', jointType: 'none' },
      { id: 'e3', sourceNodeId: 'n_host', sourcePortId: 'i2c1_out', targetNodeId: 'n_bridge', targetPortId: 'i2c_in', jointType: 'none' },
      { id: 'e4', sourceNodeId: 'n_bridge', sourcePortId: 'ow_out', targetNodeId: 'n_term', targetPortId: 'dq_in', jointType: 'none' },
      { id: 'e5', sourceNodeId: 'n_bridge', sourcePortId: 'pwr_ow_out', targetNodeId: 'n_term', targetPortId: 'vdd_in', jointType: 'none' },
      { id: 'e6', sourceNodeId: 'n_bridge', sourcePortId: 'gnd_ow_out', targetNodeId: 'n_term', targetPortId: 'gnd_in', jointType: 'none' },
    ],
  },

  isolated_bus_valid: {
    name: '2. Isolated Sensor Bus (Valid)',
    sheetId: 'isolated_i2c_carrier',
    nodes: [
      { id: 'n_host', moduleId: 'rpi_40pin_host', x: 40, y: 140, variant: 'rpi_3b_plus', groundDomain: 'GND_SYS' },
      { id: 'n_isopwr', moduleId: 'iso_dcdc_5v_3v3', x: 450, y: 30, groundDomain: 'GND_ISO' },
      { id: 'n_isomux', moduleId: 'iso_i2c_mux', x: 450, y: 260, i2cAddr: '0x70', groundDomain: 'GND_ISO' },
      { id: 'n_bme', moduleId: 'bme280_sensor', x: 900, y: 250, i2cAddr: '0x76', groundDomain: 'GND_ISO' },
    ],
    edges: [
      { id: 'e1', sourceNodeId: 'n_host', sourcePortId: 'pwr_5v_out', targetNodeId: 'n_isopwr', targetPortId: 'vin_pri_5v', jointType: 'none' },
      { id: 'e2', sourceNodeId: 'n_host', sourcePortId: 'gnd_sys_out', targetNodeId: 'n_isopwr', targetPortId: 'gnd_pri', jointType: 'none' },
      { id: 'e3', sourceNodeId: 'n_host', sourcePortId: 'pwr_3v3_out', targetNodeId: 'n_isomux', targetPortId: 'pwr_in', jointType: 'none' },
      { id: 'e4', sourceNodeId: 'n_host', sourcePortId: 'gnd_sys_out', targetNodeId: 'n_isomux', targetPortId: 'gnd_in', jointType: 'none' },
      { id: 'e5', sourceNodeId: 'n_host', sourcePortId: 'i2c1_out', targetNodeId: 'n_isomux', targetPortId: 'i2c_up', jointType: 'none' },
      { id: 'e6', sourceNodeId: 'n_isopwr', sourcePortId: 'vout_iso_3v3', targetNodeId: 'n_isomux', targetPortId: 'pwr_iso_in', jointType: 'none' },
      { id: 'e7', sourceNodeId: 'n_isopwr', sourcePortId: 'gnd_iso_out', targetNodeId: 'n_isomux', targetPortId: 'gnd_iso_in', jointType: 'none' },
      { id: 'e8', sourceNodeId: 'n_isopwr', sourcePortId: 'vout_iso_3v3', targetNodeId: 'n_bme', targetPortId: 'vdd_3v3', jointType: 'none' },
      { id: 'e9', sourceNodeId: 'n_isomux', sourcePortId: 'gnd_iso_out', targetNodeId: 'n_bme', targetPortId: 'gnd_in', jointType: 'none' },
      { id: 'e10', sourceNodeId: 'n_isomux', sourcePortId: 'i2c_ch0', targetNodeId: 'n_bme', targetPortId: 'i2c_in', jointType: 'none' },
    ],
  },

  isolation_breach_demo: {
    name: '3. Isolation Breach Demo (Error)',
    sheetId: 'isolation_breach_test',
    nodes: [
      { id: 'n_host', moduleId: 'rpi_40pin_host', x: 40, y: 140, variant: 'rpi_3b_plus', groundDomain: 'GND_SYS' },
      { id: 'n_isopwr', moduleId: 'iso_dcdc_5v_3v3', x: 450, y: 30, groundDomain: 'GND_ISO' },
      { id: 'n_isomux', moduleId: 'iso_i2c_mux', x: 450, y: 260, i2cAddr: '0x70', groundDomain: 'GND_ISO' },
      { id: 'n_bme', moduleId: 'bme280_sensor', x: 900, y: 250, i2cAddr: '0x76', groundDomain: 'GND_ISO' },
    ],
    edges: [
      { id: 'e1', sourceNodeId: 'n_host', sourcePortId: 'pwr_5v_out', targetNodeId: 'n_isopwr', targetPortId: 'vin_pri_5v', jointType: 'none' },
      { id: 'e2', sourceNodeId: 'n_host', sourcePortId: 'gnd_sys_out', targetNodeId: 'n_isopwr', targetPortId: 'gnd_pri', jointType: 'none' },
      { id: 'e3', sourceNodeId: 'n_host', sourcePortId: 'pwr_3v3_out', targetNodeId: 'n_isomux', targetPortId: 'pwr_in', jointType: 'none' },
      { id: 'e4', sourceNodeId: 'n_host', sourcePortId: 'gnd_sys_out', targetNodeId: 'n_isomux', targetPortId: 'gnd_in', jointType: 'none' },
      { id: 'e5', sourceNodeId: 'n_host', sourcePortId: 'i2c1_out', targetNodeId: 'n_isomux', targetPortId: 'i2c_up', jointType: 'none' },
      { id: 'e6', sourceNodeId: 'n_isopwr', sourcePortId: 'vout_iso_3v3', targetNodeId: 'n_isomux', targetPortId: 'pwr_iso_in', jointType: 'none' },
      { id: 'e7', sourceNodeId: 'n_isopwr', sourcePortId: 'gnd_iso_out', targetNodeId: 'n_isomux', targetPortId: 'gnd_iso_in', jointType: 'none' },
      // Accidental short: Host 3V3_SYS wired straight around the barrier to the isolated BME280!
      { id: 'e_breach_pwr', sourceNodeId: 'n_host', sourcePortId: 'pwr_3v3_out', targetNodeId: 'n_bme', targetPortId: 'vdd_3v3', jointType: 'none' },
      { id: 'e9', sourceNodeId: 'n_isomux', sourcePortId: 'gnd_iso_out', targetNodeId: 'n_bme', targetPortId: 'gnd_in', jointType: 'none' },
      { id: 'e10', sourceNodeId: 'n_isomux', sourcePortId: 'i2c_ch0', targetNodeId: 'n_bme', targetPortId: 'i2c_in', jointType: 'none' },
    ],
  },

  ground_joint_demo: {
    name: '4. Intentional Ground Joint (Advisory)',
    sheetId: 'isolated_emc_ground_tie',
    nodes: [
      { id: 'n_host', moduleId: 'rpi_40pin_host', x: 40, y: 160, variant: 'nxp_frdm_imx93', groundDomain: 'GND_SYS' },
      { id: 'n_isopwr', moduleId: 'iso_dcdc_5v_3v3', x: 450, y: 30, groundDomain: 'GND_ISO' },
      { id: 'n_isomux', moduleId: 'iso_i2c_mux', x: 450, y: 245, i2cAddr: '0x70', groundDomain: 'GND_ISO' },
      { id: 'n_joint', moduleId: 'ground_joint_bridge', x: 450, y: 540, jointType: 'rc_snubber', groundDomain: 'GND_ISO' },
      { id: 'n_bme', moduleId: 'bme280_sensor', x: 900, y: 250, i2cAddr: '0x76', groundDomain: 'GND_ISO' },
    ],
    edges: [
      { id: 'e1', sourceNodeId: 'n_host', sourcePortId: 'pwr_5v_out', targetNodeId: 'n_isopwr', targetPortId: 'vin_pri_5v', jointType: 'none' },
      { id: 'e2', sourceNodeId: 'n_host', sourcePortId: 'gnd_sys_out', targetNodeId: 'n_isopwr', targetPortId: 'gnd_pri', jointType: 'none' },
      { id: 'e3', sourceNodeId: 'n_host', sourcePortId: 'pwr_3v3_out', targetNodeId: 'n_isomux', targetPortId: 'pwr_in', jointType: 'none' },
      { id: 'e4', sourceNodeId: 'n_host', sourcePortId: 'gnd_sys_out', targetNodeId: 'n_isomux', targetPortId: 'gnd_in', jointType: 'none' },
      { id: 'e5', sourceNodeId: 'n_host', sourcePortId: 'i2c1_out', targetNodeId: 'n_isomux', targetPortId: 'i2c_up', jointType: 'none' },
      { id: 'e6', sourceNodeId: 'n_isopwr', sourcePortId: 'vout_iso_3v3', targetNodeId: 'n_isomux', targetPortId: 'pwr_iso_in', jointType: 'none' },
      { id: 'e7', sourceNodeId: 'n_isopwr', sourcePortId: 'gnd_iso_out', targetNodeId: 'n_isomux', targetPortId: 'gnd_iso_in', jointType: 'none' },
      { id: 'e8', sourceNodeId: 'n_isopwr', sourcePortId: 'vout_iso_3v3', targetNodeId: 'n_bme', targetPortId: 'vdd_3v3', jointType: 'none' },
      { id: 'e9', sourceNodeId: 'n_isomux', sourcePortId: 'gnd_iso_out', targetNodeId: 'n_bme', targetPortId: 'gnd_in', jointType: 'none' },
      { id: 'e10', sourceNodeId: 'n_isomux', sourcePortId: 'i2c_ch0', targetNodeId: 'n_bme', targetPortId: 'i2c_in', jointType: 'none' },
      // Controlled EMC ground tie via Ground Joint Block
      { id: 'e_j1', sourceNodeId: 'n_host', sourcePortId: 'gnd_sys_out', targetNodeId: 'n_joint', targetPortId: 'gnd_a', jointType: 'rc_snubber' },
      { id: 'e_j2', sourceNodeId: 'n_joint', sourcePortId: 'gnd_b', targetNodeId: 'n_bme', targetPortId: 'gnd_in', jointType: 'rc_snubber' },
    ],
  },
};

// ============================================================================
// 4. ELECTRICAL RULE CHECK (ERC), ISOLATION & GROUND JOINT ENGINE
// ============================================================================

function runErcEngine(nodes, edges) {
  const errors = [];
  const warnings = [];
  const nodeStatus = {};
  const breachEdgeIds = new Set();
  const advisoryEdgeIds = new Set();
  const intentionalJoints = [];

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const getPort = (nodeId, portId) => {
    const n = nodeMap.get(nodeId);
    if (!n) return null;
    const mod = MODULE_LIBRARY[n.moduleId];
    return mod?.ports.find((p) => p.id === portId) || null;
  };

  nodes.forEach((n) => {
    nodeStatus[n.id] = 'ok';
  });

  const markNode = (nodeId, level) => {
    if (!nodeStatus[nodeId]) return;
    if (level === 'error') nodeStatus[nodeId] = 'error';
    else if (level === 'warn' && nodeStatus[nodeId] === 'ok') nodeStatus[nodeId] = 'warn';
  };

  // 1. Required input port satisfaction check
  nodes.forEach((n) => {
    const mod = MODULE_LIBRARY[n.moduleId];
    if (!mod) return;
    mod.ports.forEach((p) => {
      if (p.dir === 'in' && p.required) {
        const connected = edges.some(
          (e) =>
            (e.targetNodeId === n.id && e.targetPortId === p.id) ||
            (e.sourceNodeId === n.id && e.sourcePortId === p.id)
        );
        if (!connected) {
          errors.push({
            id: `unconnected_${n.id}_${p.id}`,
            nodeId: n.id,
            title: `Missing required ${p.bus} input`,
            detail: `${mod.name} (${n.id}) requires "${p.label}" to be connected.`,
          });
          markNode(n.id, 'error');
        }
      }
    });
  });

  // 2. Per-edge bus, voltage, ground-domain, and host-variant checks
  edges.forEach((e) => {
    const srcNode = nodeMap.get(e.sourceNodeId);
    const tgtNode = nodeMap.get(e.targetNodeId);
    const srcPort = getPort(e.sourceNodeId, e.sourcePortId);
    const tgtPort = getPort(e.targetNodeId, e.targetPortId);
    if (!srcNode || !tgtNode || !srcPort || !tgtPort) return;

    const srcMod = MODULE_LIBRARY[srcNode.moduleId];
    const tgtMod = MODULE_LIBRARY[tgtNode.moduleId];

    if (srcPort.bus !== tgtPort.bus) {
      errors.push({
        id: `bus_mismatch_${e.id}`,
        edgeId: e.id,
        title: `Bus type mismatch (${srcPort.bus} -> ${tgtPort.bus})`,
        detail: `${srcMod.name}.${srcPort.label} cannot drive ${tgtMod.name}.${tgtPort.label}.`,
      });
      breachEdgeIds.add(e.id);
      markNode(srcNode.id, 'error');
      markNode(tgtNode.id, 'error');
    }

    if (
      srcPort.bus === 'POWER' &&
      tgtPort.bus === 'POWER' &&
      Math.abs((srcPort.voltage || 0) - (tgtPort.voltage || 0)) > 0.25
    ) {
      errors.push({
        id: `volt_mismatch_${e.id}`,
        edgeId: e.id,
        title: `Over/Under-Voltage Rail Conflict (${srcPort.voltage}V -> ${tgtPort.voltage}V)`,
        detail: `${srcMod.name}.${srcPort.label} (${srcPort.voltage}V) wired to ${tgtMod.name}.${tgtPort.label} (${tgtPort.voltage}V).`,
      });
      breachEdgeIds.add(e.id);
      markNode(srcNode.id, 'error');
      markNode(tgtNode.id, 'error');
    }

    if (srcPort.requiresUarts && srcNode.variant) {
      const hostVar = HOST_VARIANTS[srcNode.variant];
      if (hostVar && hostVar.uarts < srcPort.requiresUarts) {
        errors.push({
          id: `uart_limit_${e.id}`,
          edgeId: e.id,
          title: `Variant Peripheral Limit (${hostVar.name})`,
          detail: `${srcPort.label} requires ${srcPort.requiresUarts} hardware UARTs, but ${hostVar.name} only exposes ${hostVar.uarts}.`,
        });
        breachEdgeIds.add(e.id);
        markNode(srcNode.id, 'error');
      }
    }

    const isJointBlockInvolved = srcMod.isGroundJointBlock || tgtMod.isGroundJointBlock;
    const effectiveJoint =
      e.jointType && e.jointType !== 'none'
        ? e.jointType
        : isJointBlockInvolved
        ? srcNode.jointType || tgtNode.jointType || 'ferrite_bead'
        : 'none';

    if (effectiveJoint !== 'none') {
      advisoryEdgeIds.add(e.id);
      const jMeta = JOINT_TYPES[effectiveJoint] || JOINT_TYPES.ferrite_bead;
      intentionalJoints.push({
        edgeId: e.id,
        label: jMeta.label,
        rating: jMeta.rating,
        from: `${srcMod.name}.${srcPort.label}`,
        to: `${tgtMod.name}.${tgtPort.label}`,
        domains: `${srcNode.groundDomain || 'GND_SYS'} <-> ${tgtNode.groundDomain || 'GND_ISO'}`,
      });
      markNode(srcNode.id, 'warn');
      markNode(tgtNode.id, 'warn');
    } else if (srcPort.bus === 'GROUND' && tgtPort.bus === 'GROUND') {
      const srcGnd =
        srcMod.isolatedBarrier && srcPort.domainGroup === 'pri'
          ? 'GND_SYS'
          : srcNode.groundDomain || srcMod.defaultGround;
      const tgtGnd =
        tgtMod.isolatedBarrier && tgtPort.domainGroup === 'pri'
          ? 'GND_SYS'
          : tgtNode.groundDomain || tgtMod.defaultGround;

      if (srcGnd !== tgtGnd) {
        errors.push({
          id: `gnd_short_${e.id}`,
          edgeId: e.id,
          title: `Direct Ground Domain Short (${srcGnd} <-> ${tgtGnd})`,
          detail: `Unbonded 0Ω wire ties ${srcGnd} directly to ${tgtGnd}. Insert a Ground Tie block or set an intentional joint type (Ferrite / RC / Star).`,
        });
        breachEdgeIds.add(e.id);
        markNode(srcNode.id, 'error');
        markNode(tgtNode.id, 'error');
      }
    }
  });

  // 3. Host 3.3V current budget check
  nodes
    .filter((n) => n.moduleId === 'rpi_40pin_host')
    .forEach((hostNode) => {
      const hostVar = HOST_VARIANTS[hostNode.variant || 'rpi_3b_plus'];
      let drawMa = 0;
      edges.forEach((e) => {
        if (e.sourceNodeId === hostNode.id && e.sourcePortId === 'pwr_3v3_out') {
          const tp = getPort(e.targetNodeId, e.targetPortId);
          if (tp && tp.currentMa > 0) drawMa += tp.currentMa;
        }
      });
      if (hostVar && drawMa > hostVar.max3v3Ma) {
        errors.push({
          id: `budget_${hostNode.id}`,
          nodeId: hostNode.id,
          title: `3.3V Rail Current Budget Exceeded (${drawMa}mA / ${hostVar.max3v3Ma}mA)`,
          detail: `${hostVar.name} supplies max ${hostVar.max3v3Ma}mA on 3V3_SYS. Add a dedicated 5V->3.3V Buck Regulator.`,
        });
        markNode(hostNode.id, 'error');
      }
    });

  // 4. I2C Address Collision Check
  const i2cAdj = new Map();
  edges.forEach((e) => {
    const sp = getPort(e.sourceNodeId, e.sourcePortId);
    const tp = getPort(e.targetNodeId, e.targetPortId);
    if (sp?.bus === 'I2C' && tp?.bus === 'I2C') {
      const a = `${e.sourceNodeId}:${e.sourcePortId}`;
      const b = `${e.targetNodeId}:${e.targetPortId}`;
      if (!i2cAdj.has(a)) i2cAdj.set(a, []);
      if (!i2cAdj.has(b)) i2cAdj.set(b, []);
      i2cAdj.get(a).push(b);
      i2cAdj.get(b).push(a);
    }
  });

  const visitedI2c = new Set();
  for (const startKey of i2cAdj.keys()) {
    if (visitedI2c.has(startKey)) continue;
    const queue = [startKey];
    const netNodes = new Set();
    while (queue.length) {
      const curr = queue.shift();
      if (visitedI2c.has(curr)) continue;
      visitedI2c.add(curr);
      const [nid, pid] = curr.split(':');
      const p = getPort(nid, pid);
      if (p?.dir === 'in') netNodes.add(nid);
      (i2cAdj.get(curr) || []).forEach((nxt) => {
        if (!visitedI2c.has(nxt)) queue.push(nxt);
      });
    }
    const addrMap = new Map();
    netNodes.forEach((nid) => {
      const n = nodeMap.get(nid);
      const addr = n?.i2cAddr;
      if (!addr) return;
      if (addrMap.has(addr)) {
        const otherId = addrMap.get(addr);
        errors.push({
          id: `i2c_collision_${otherId}_${nid}`,
          nodeId: nid,
          title: `I2C Address Collision (${addr})`,
          detail: `Both ${otherId} and ${nid} share I2C address ${addr} on the same bus segment.`,
        });
        markNode(nid, 'error');
        markNode(otherId, 'error');
      } else {
        addrMap.set(addr, nid);
      }
    });
  }

  // 5. Galvanic Isolation Barrier Verification
  const domainAdj = new Map();
  const addDomainLink = (u, v, edgeId) => {
    if (!domainAdj.has(u)) domainAdj.set(u, []);
    if (!domainAdj.has(v)) domainAdj.set(v, []);
    domainAdj.get(u).push({ to: v, edgeId });
    domainAdj.get(v).push({ to: u, edgeId });
  };

  edges.forEach((e) => {
    const srcNode = nodeMap.get(e.sourceNodeId);
    const tgtNode = nodeMap.get(e.targetNodeId);
    const sp = getPort(e.sourceNodeId, e.sourcePortId);
    const tp = getPort(e.targetNodeId, e.targetPortId);
    if (!srcNode || !tgtNode || !sp || !tp) return;

    const srcMod = MODULE_LIBRARY[srcNode.moduleId];
    const tgtMod = MODULE_LIBRARY[tgtNode.moduleId];

    const isIntentional =
      (e.jointType && e.jointType !== 'none') ||
      srcMod.isGroundJointBlock ||
      tgtMod.isGroundJointBlock;
    if (isIntentional) return;

    const u = `${srcNode.id}:${srcMod.isolatedBarrier ? sp.domainGroup : 'pri'}`;
    const v = `${tgtNode.id}:${tgtMod.isolatedBarrier ? tp.domainGroup : 'pri'}`;
    addDomainLink(u, v, e.id);
  });

  const isolationBarriers = [];
  nodes.forEach((n) => {
    const mod = MODULE_LIBRARY[n.moduleId];
    if (!mod?.isolatedBarrier) return;

    const start = `${n.id}:pri`;
    const goal = `${n.id}:sec`;

    const queue = [start];
    const parent = new Map([[start, null]]);
    let breached = false;

    while (queue.length > 0) {
      const curr = queue.shift();
      if (curr === goal) {
        breached = true;
        break;
      }
      for (const step of domainAdj.get(curr) || []) {
        if (!parent.has(step.to)) {
          parent.set(step.to, { prev: curr, edgeId: step.edgeId });
          queue.push(step.to);
        }
      }
    }

    if (breached) {
      const pathEdges = [];
      let cur = goal;
      while (parent.get(cur)) {
        const info = parent.get(cur);
        pathEdges.push(info.edgeId);
        breachEdgeIds.add(info.edgeId);
        cur = info.prev;
      }
      errors.push({
        id: `iso_breach_${n.id}`,
        nodeId: n.id,
        title: `Galvanic Isolation Barrier Breached (${mod.name})`,
        detail: `Primary (Side 1) and Isolated Secondary (Side 2) of ${n.id} are electrically shorted around the barrier via ${pathEdges.length} wire(s)!`,
      });
      markNode(n.id, 'error');
      isolationBarriers.push({ nodeId: n.id, name: mod.name, intact: false });
    } else {
      isolationBarriers.push({ nodeId: n.id, name: mod.name, intact: true });
    }
  });

  if (intentionalJoints.length > 0) {
    warnings.push({
      id: 'intentional_joints_active',
      title: `${intentionalJoints.length} Intentional Ground / EMC Joint Link(s) Active`,
      detail:
        'Cross-domain ties are marked as controlled schematic net-ties / ferrite / RC elements rather than hard shorts.',
    });
  }

  return {
    errors,
    warnings,
    nodeStatus,
    breachEdgeIds,
    advisoryEdgeIds,
    isolationBarriers,
    intentionalJoints,
  };
}

// ============================================================================
// 5. MULTI-WIRE LANE-SEPARATED & OBSTACLE-AWARE ORTHOGONAL ROUTER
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
    if (Math.hypot(pt.x - last.x, pt.y - last.y) < 0.8) continue;
    if (simplified.length >= 2) {
      const prev = simplified[simplified.length - 2];
      const sameX = Math.abs(prev.x - last.x) < 0.8 && Math.abs(last.x - pt.x) < 0.8;
      const sameY = Math.abs(prev.y - last.y) < 0.8 && Math.abs(last.y - pt.y) < 0.8;
      if (sameX || sameY) {
        simplified[simplified.length - 1] = pt;
        continue;
      }
    }
    simplified.push(pt);
  }
  return simplified;
}

/**
 * Routes all visible edges together on a shared 12px schematic grid so:
 *  1) Wires route cleanly around all hardware block bounding boxes.
 *  2) Parallel wires repel each other into adjacent 12px lanes instead of stacking on top of each other.
 *  3) Left-side and right-side port orientations are respected accurately.
 */
function routeAllVisibleEdges(visibleEdges, nodes, nodeSizes, portPositions, routingMode) {
  const routedMap = new Map();
  if (visibleEdges.length === 0) return routedMap;

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const pad = 14;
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

  // Compute global grid bounds
  const allXs = obstacles.flatMap((o) => [o.minX, o.maxX]);
  const allYs = obstacles.flatMap((o) => [o.minY, o.maxY]);
  visibleEdges.forEach((ed) => {
    const sp = portPositions[`${ed.sourceNodeId}:${ed.sourcePortId}`];
    const tp = portPositions[`${ed.targetNodeId}:${ed.targetPortId}`];
    if (sp && tp) {
      allXs.push(sp.x, tp.x);
      allYs.push(sp.y, tp.y);
    }
  });

  if (allXs.length === 0) return routedMap;

  const grid = 12;
  const minX = Math.floor((Math.min(...allXs) - 96) / grid) * grid;
  const minY = Math.floor((Math.min(...allYs) - 96) / grid) * grid;
  const maxX = Math.ceil((Math.max(...allXs) + 96) / grid) * grid;
  const maxY = Math.ceil((Math.max(...allYs) + 96) / grid) * grid;

  const cols = Math.min(200, Math.max(16, Math.round((maxX - minX) / grid) + 1));
  const rows = Math.min(160, Math.max(16, Math.round((maxY - minY) / grid) + 1));

  const toCell = (x, y) => ({
    c: Math.max(0, Math.min(cols - 1, Math.round((x - minX) / grid))),
    r: Math.max(0, Math.min(rows - 1, Math.round((y - minY) / grid))),
  });
  const toWorld = (c, r) => ({ x: minX + c * grid, y: minY + r * grid });

  // Precompute static obstacle mask
  const blocked = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const pt = toWorld(c, r);
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        if (pt.x > ob.minX && pt.x < ob.maxX && pt.y > ob.minY && pt.y < ob.maxY) {
          blocked[r * cols + c] = 1;
          break;
        }
      }
    }
  }

  // Shared occupancy arrays across wires so parallel wires separate into distinct lanes!
  const occHoriz = new Uint8Array(cols * rows);
  const occVert = new Uint8Array(cols * rows);
  const occTurn = new Uint8Array(cols * rows);

  // Count port fanout index so wires leaving the same side stagger stubs cleanly
  const portStubCounter = new Map();

  // Sort shorter / direct wires first so buses lay down clean inner->outer parallel tracks
  const orderedEdges = [...visibleEdges].sort((a, b) => {
    const sa = portPositions[`${a.sourceNodeId}:${a.sourcePortId}`];
    const ta = portPositions[`${a.targetNodeId}:${a.targetPortId}`];
    const sb = portPositions[`${b.sourceNodeId}:${b.sourcePortId}`];
    const tb = portPositions[`${b.targetNodeId}:${b.targetPortId}`];
    if (!sa || !ta || !sb || !tb) return 0;
    const da = Math.abs(ta.x - sa.x) + Math.abs(ta.y - sa.y);
    const db = Math.abs(tb.x - sb.x) + Math.abs(tb.y - sb.y);
    return da - db;
  });

  const dirs = [
    [1, 0],  // 0: East
    [-1, 0], // 1: West
    [0, 1],  // 2: South
    [0, -1], // 3: North
  ];

  orderedEdges.forEach((ed, idx) => {
    const srcPos = portPositions[`${ed.sourceNodeId}:${ed.sourcePortId}`];
    const tgtPos = portPositions[`${ed.targetNodeId}:${ed.targetPortId}`];
    if (!srcPos || !tgtPos) return;

    const srcNode = nodeMap.get(ed.sourceNodeId);
    const tgtNode = nodeMap.get(ed.targetNodeId);
    const srcPort = MODULE_LIBRARY[srcNode?.moduleId]?.ports.find((p) => p.id === ed.sourcePortId);
    const tgtPort = MODULE_LIBRARY[tgtNode?.moduleId]?.ports.find((p) => p.id === ed.targetPortId);

    const srcSide = srcPort ? getEffectivePortSide(srcNode, srcPort) : 'right';
    const tgtSide = tgtPort ? getEffectivePortSide(tgtNode, tgtPort) : 'left';

    const srcDirSign = srcSide === 'right' ? 1 : -1;
    const tgtDirSign = tgtSide === 'right' ? 1 : -1;

    // Stagger stub lengths slightly for wires on the same block side
    const sideKey = `${ed.sourceNodeId}:${srcSide}`;
    const sideOrd = portStubCounter.get(sideKey) || 0;
    portStubCounter.set(sideKey, sideOrd + 1);

    const baseStub = 24;
    const pStartStub = { x: srcPos.x + srcDirSign * baseStub, y: srcPos.y };
    const pEndStub = { x: tgtPos.x + tgtDirSign * baseStub, y: tgtPos.y };

    // Simple elbow fallback (still lane-staggered so wires don't overlap!)
    const staggeredElbow = () => {
      const laneShift = ((idx % 7) - 3) * 10;
      if (srcSide === 'right' && tgtSide === 'left' && pStartStub.x <= pEndStub.x) {
        const midX = (pStartStub.x + pEndStub.x) / 2 + laneShift;
        return simplifyOrthogonalPoints([
          { x: srcPos.x, y: srcPos.y },
          { x: midX, y: srcPos.y },
          { x: midX, y: tgtPos.y },
          { x: tgtPos.x, y: tgtPos.y },
        ]);
      }
      const stubOutA = srcPos.x + srcDirSign * (24 + (sideOrd % 4) * 10);
      const stubOutB = tgtPos.x + tgtDirSign * (24 + (idx % 4) * 10);
      const midY = (srcPos.y + tgtPos.y) / 2 + laneShift;
      return simplifyOrthogonalPoints([
        { x: srcPos.x, y: srcPos.y },
        { x: stubOutA, y: srcPos.y },
        { x: stubOutA, y: midY },
        { x: stubOutB, y: midY },
        { x: stubOutB, y: tgtPos.y },
        { x: tgtPos.x, y: tgtPos.y },
      ]);
    };

    if (routingMode !== 'smart') {
      routedMap.set(ed.id, staggeredElbow());
      return;
    }

    const sCell = toCell(pStartStub.x, pStartStub.y);
    const eCell = toCell(pEndStub.x, pEndStub.y);
    const initDir = srcDirSign > 0 ? 0 : 1;

    const heap = [];
    pushMinHeap(heap, {
      c: sCell.c,
      r: sCell.r,
      dir: initDir,
      g: 0,
      f: Math.abs(eCell.c - sCell.c) + Math.abs(eCell.r - sCell.r),
      parent: null,
    });

    const bestG = new Float32Array(cols * rows * 4);
    bestG.fill(1e9);
    bestG[(sCell.r * cols + sCell.c) * 4 + initDir] = 0;

    let goal = null;
    let steps = 0;

    while (heap.length > 0 && steps < 9000) {
      steps++;
      const curr = popMinHeap(heap);

      if (curr.c === eCell.c && curr.r === eCell.r) {
        goal = curr;
        break;
      }

      const currState = (curr.r * cols + curr.c) * 4 + curr.dir;
      if (curr.g > bestG[currState]) continue;

      for (let d = 0; d < 4; d++) {
        const nc = curr.c + dirs[d][0];
        const nr = curr.r + dirs[d][1];
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;

        const cellIdx = nr * cols + nc;
        const isEndpoint = (nc === sCell.c && nr === sCell.r) || (nc === eCell.c && nr === eCell.r);
        if (!isEndpoint && blocked[cellIdx]) continue;

        const isTurn = curr.dir !== d;
        const isHoriz = d === 0 || d === 1;

        let stepCost = 1.0;
        if (isTurn) {
          stepCost += 3.4;
          if (occTurn[curr.r * cols + curr.c] > 0) stepCost += 32;
        }

        // Parallel wire repulsion -> pushes each wire onto its own clean 12px lane!
        if (isHoriz) {
          if (occHoriz[cellIdx] > 0) stepCost += 65 * occHoriz[cellIdx];
          if (occVert[cellIdx] > 0) stepCost += 9; // 90-deg crossing penalty
        } else {
          if (occVert[cellIdx] > 0) stepCost += 65 * occVert[cellIdx];
          if (occHoriz[cellIdx] > 0) stepCost += 9;
        }

        const ng = curr.g + stepCost;
        const nextState = cellIdx * 4 + d;
        if (ng >= bestG[nextState]) continue;
        bestG[nextState] = ng;

        const h = (Math.abs(eCell.c - nc) + Math.abs(eCell.r - nr)) * 1.05;
        pushMinHeap(heap, {
          c: nc,
          r: nr,
          dir: d,
          g: ng,
          f: ng + h,
          parent: curr,
        });
      }
    }

    if (!goal) {
      routedMap.set(ed.id, staggeredElbow());
      return;
    }

    // Reconstruct cell path and record lane occupancy for subsequent wires
    const cellChain = [];
    let cur = goal;
    while (cur) {
      cellChain.push(cur);
      cur = cur.parent;
    }
    cellChain.reverse();

    for (let i = 0; i < cellChain.length; i++) {
      const nodeCell = cellChain[i];
      const cIdx = nodeCell.r * cols + nodeCell.c;
      if (i > 0) {
        const prevCell = cellChain[i - 1];
        if (prevCell.r === nodeCell.r) {
          occHoriz[cIdx] = Math.min(255, occHoriz[cIdx] + 1);
        } else {
          occVert[cIdx] = Math.min(255, occVert[cIdx] + 1);
        }
        if (prevCell.dir !== nodeCell.dir) {
          const pIdx = prevCell.r * cols + prevCell.c;
          occTurn[pIdx] = Math.min(255, occTurn[pIdx] + 1);
        }
      }
    }

    const raw = cellChain.map((cell) => toWorld(cell.c, cell.r));

    // Clamp first & last stub X outside the port's side so it always exits/enters horizontally outward
    if (raw.length > 0) {
      raw[0].x =
        srcDirSign > 0
          ? Math.max(srcPos.x + 16, raw[0].x)
          : Math.min(srcPos.x - 16, raw[0].x);
      raw[lastIdx(raw)].x =
        tgtDirSign > 0
          ? Math.max(tgtPos.x + 16, raw[lastIdx(raw)].x)
          : Math.min(tgtPos.x - 16, raw[lastIdx(raw)].x);
    }

    const pts = [
      { x: srcPos.x, y: srcPos.y },
      { x: raw[0].x, y: srcPos.y },
    ];
    for (let i = 0; i < raw.length; i++) {
      const pt = raw[i];
      const prev = pts[pts.length - 1];
      if (Math.abs(prev.x - pt.x) > 0.5 && Math.abs(prev.y - pt.y) > 0.5) {
        pts.push({ x: pt.x, y: prev.y });
      }
      pts.push(pt);
    }
    const endLeadX = raw[raw.length - 1].x;
    const beforeEnd = pts[pts.length - 1];
    if (Math.abs(beforeEnd.y - tgtPos.y) > 0.5) {
      pts.push({ x: endLeadX, y: tgtPos.y });
    }
    pts.push({ x: tgtPos.x, y: tgtPos.y });

    routedMap.set(ed.id, simplifyOrthogonalPoints(pts));
  });

  return routedMap;
}

function lastIdx(arr) {
  return arr.length - 1;
}

function pointsToRoundedSvgPath(pts, radius = 8) {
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
    if (r < 1.5) {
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

  // Multi-wire lane-separated orthogonal router across all visible wires
  const routedPaths = useMemo(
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

  const resetNodePortSides = (nodeId) => {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== nodeId) return n;
        const copy = { ...n };
        delete copy.portSides;
        return copy;
      })
    );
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
            title="Toggle lane-separated obstacle-avoiding orthogonal wire routing"
          >
            <GitBranch className="w-3.5 h-3.5" />
            {routingMode === 'smart' ? 'Lanes: Separated' : 'Lanes: Simple'}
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
        {/* LEFT SIDEBAR: SEARCHABLE BLOCK CATALOG */}
        <aside className="w-64 bg-slate-900/80 border-r border-slate-800 flex flex-col shrink-0">
          <div className="p-3 border-b border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Block Catalog
              </span>
              <span
                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700"
                title="Currently loaded from the built-in prototype MODULE_LIBRARY inside App.jsx"
              >
                Built-in ({filteredCatalog.length})
              </span>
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
            <div>• Select any block &rarr; Config to flip pins L/R</div>
            <div>• Use top Wires bar to hide Power/GND</div>
            <div>• Press <span className="font-mono text-slate-200">F</span> to fit sheet to screen</div>
          </div>
        </aside>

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

                  const d = pointsToRoundedSvgPath(pts, 7);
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
                      {/* Dark halo underneath each wire so crossings stay visually crisp */}
                      <path
                        d={d}
                        fill="none"
                        stroke="#060a13"
                        strokeWidth={isSelected ? 7.5 : 5}
                        strokeLinecap="round"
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

                const leftPorts = mod.ports.filter((p) => getEffectivePortSide(node, p) === 'left');
                const rightPorts = mod.ports.filter((p) => getEffectivePortSide(node, p) === 'right');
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

        {/* RIGHT SIDEBAR: CONTEXT INSPECTOR, PIN SIDE LAYOUT, RELATED SWAP & ERC */}
        <aside className="w-80 bg-slate-900/90 border-l border-slate-800 flex flex-col shrink-0">
          <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-950/60 text-xs font-medium">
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

          <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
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
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">{selectedMod.name}</div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {selectedNode.id} · v{selectedMod.version}
                        </div>
                      </div>
                      <button
                        onClick={() => deleteSelectedNode(selectedNode.id)}
                        className="p-1.5 rounded bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30"
                        title="Remove block"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <p className="text-slate-300 leading-relaxed">{selectedMod.description}</p>

                    {selectedNode.moduleId === 'rpi_40pin_host' && (
                      <div className="space-y-1.5 p-2.5 rounded-lg bg-slate-950 border border-slate-800">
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

                    {/* Ground Domain Assignment */}
                    <div className="space-y-1.5">
                      <label className="block text-slate-300 font-medium">Ground Domain</label>
                      <select
                        value={selectedNode.groundDomain || 'GND_SYS'}
                        onChange={(e) =>
                          setNodes((prev) =>
                            prev.map((n) =>
                              n.id === selectedNode.id ? { ...n, groundDomain: e.target.value } : n
                            )
                          )
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded-md px-2.5 py-1.5 text-xs"
                      >
                        {Object.entries(GROUND_DOMAINS).map(([gk, gv]) => (
                          <option key={gk} value={gk}>
                            {gv.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* I2C Address Input */}
                    {selectedMod.defaultI2cAddr && (
                      <div className="space-y-1.5">
                        <label className="block text-slate-300 font-medium">I2C Slave Address</label>
                        <input
                          type="text"
                          value={selectedNode.i2cAddr || ''}
                          onChange={(e) =>
                            setNodes((prev) =>
                              prev.map((n) =>
                                n.id === selectedNode.id ? { ...n, i2cAddr: e.target.value.trim() } : n
                              )
                            )
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-md px-2.5 py-1.5 text-xs font-mono"
                        />
                      </div>
                    )}

                    {/* NEW: PER-PIN LEFT / RIGHT SIDE PLACEMENT CONTROLS */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Pin Side Placement (Left / Right)
                        </span>
                        {selectedNode.portSides && Object.keys(selectedNode.portSides).length > 0 && (
                          <button
                            onClick={() => resetNodePortSides(selectedNode.id)}
                            className="text-[10px] text-amber-300 hover:text-amber-200 flex items-center gap-1"
                            title="Reset all pins to default sides"
                          >
                            <RotateCcw className="w-3 h-3" /> Reset
                          </button>
                        )}
                      </div>
                      <div className="rounded-lg bg-slate-950 border border-slate-800 divide-y divide-slate-800/80">
                        {selectedMod.ports.map((p) => {
                          const side = getEffectivePortSide(selectedNode, p);
                          return (
                            <div
                              key={p.id}
                              className="px-2.5 py-1.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-[11px] font-mono text-slate-200 truncate">
                                  {p.label}
                                </div>
                                <div className="text-[9px] font-mono text-slate-500">
                                  {p.bus}
                                  {p.domainGroup === 'sec' ? ' · ISO Side 2' : ''}
                                </div>
                              </div>
                              <button
                                onClick={() => flipNodePortSide(selectedNode.id, p)}
                                className={`px-2 py-0.5 rounded text-[10px] font-mono border flex items-center gap-1 shrink-0 transition ${
                                  side === 'left'
                                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:border-sky-400'
                                    : 'bg-purple-500/15 border-purple-500/40 text-purple-200 hover:border-purple-300'
                                }`}
                                title="Click to move pin to the opposite side of the block"
                              >
                                <ArrowLeftRight className="w-2.5 h-2.5" />
                                {side === 'left' ? 'Left' : 'Right'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Documentation Links */}
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Datasheets &amp; Docs
                      </div>
                      {selectedMod.docs.map((doc, idx) => (
                        <a
                          key={idx}
                          href={doc.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between p-2 rounded bg-slate-950 border border-slate-800 hover:border-sky-500/50 text-sky-300"
                        >
                          <span className="truncate">{doc.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-lg bg-slate-950/60 border border-slate-800 text-slate-400 text-center">
                    Click any hardware block or wire on the canvas to configure parameters, flip pin sides, or set EMC ground joints.
                  </div>
                )}
              </>
            )}

            {/* TAB 2: RELATED BLOCKS & IN-PLACE SWAP */}
            {inspectorTab === 'related' && (
              <div className="space-y-3">
                {!selectedNode || !selectedMod ? (
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-slate-400">
                    Select a block on the canvas (e.g. an I2C Mux or Regulator) to see compatible alternatives.
                  </div>
                ) : selectedMod.related.length === 0 ? (
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-slate-400">
                    No direct drop-in alternatives registered for {selectedMod.name}.
                  </div>
                ) : (
                  selectedMod.related.map((relId) => {
                    const rel = MODULE_LIBRARY[relId];
                    if (!rel) return null;
                    return (
                      <div
                        key={rel.id}
                        className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-white">{rel.name}</div>
                            <div className="text-[10px] text-slate-400">{rel.category}</div>
                          </div>
                          {rel.isolatedBarrier && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40">
                              ISOLATED
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">{rel.description}</p>
                        <div className="flex gap-2 pt-1">
                          <button
                            onClick={() => swapNodeModule(selectedNode.id, rel.id)}
                            className="flex-1 py-1.5 px-2.5 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/40 font-medium flex items-center justify-center gap-1.5"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Swap on Canvas
                          </button>
                          <button
                            onClick={() => addModuleToCanvas(rel.id)}
                            className="py-1.5 px-2.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                          >
                            + Add
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* TAB 3: LIVE ERC, ISOLATION BARRIERS & INTENTIONAL JOINTS */}
            {inspectorTab === 'erc' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Galvanic Isolation Barriers
                  </h3>
                  {erc.isolationBarriers.length === 0 ? (
                    <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 text-slate-400 text-[11px]">
                      No galvanic isolation blocks placed on this sheet.
                    </div>
                  ) : (
                    erc.isolationBarriers.map((b) => (
                      <div
                        key={b.nodeId}
                        onClick={() => setSelectedNodeId(b.nodeId)}
                        className={`p-2.5 rounded-lg border cursor-pointer flex items-center justify-between ${
                          b.intact
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                            : 'bg-rose-500/15 border-rose-500/50 text-rose-200'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Shield className="w-4 h-4 shrink-0" />
                          <div>
                            <div className="font-semibold">{b.name}</div>
                            <div className="text-[10px] font-mono opacity-80">{b.nodeId}</div>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-950/70">
                          {b.intact ? 'INTACT' : 'BREACHED'}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Intentional Ground &amp; EMC Joints
                  </h3>
                  {erc.intentionalJoints.length === 0 ? (
                    <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 text-slate-400 text-[11px]">
                      No intentional cross-domain ground ties active.
                    </div>
                  ) : (
                    erc.intentionalJoints.map((j) => (
                      <div
                        key={j.edgeId}
                        onClick={() => {
                          setSelectedEdgeId(j.edgeId);
                          setSelectedNodeId(null);
                          setInspectorTab('config');
                        }}
                        className="p-2.5 rounded-lg border bg-amber-500/10 border-amber-500/40 text-amber-200 cursor-pointer space-y-1"
                      >
                        <div className="flex items-center justify-between font-semibold">
                          <span className="flex items-center gap-1.5">
                            <Anchor className="w-3.5 h-3.5 text-amber-300" />
                            {j.label}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-950/70">
                            ADVISORY
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-amber-100/90">{j.domains}</div>
                        <div className="text-[10px] font-mono text-slate-300">{j.rating}</div>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Electrical Rule Checks ({erc.errors.length})
                  </h3>
                  {erc.errors.length === 0 ? (
                    <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                      <span>All power rails, bus protocols, I2C addresses, and isolation domains pass!</span>
                    </div>
                  ) : (
                    erc.errors.map((err) => (
                      <div
                        key={err.id}
                        onClick={() => {
                          if (err.nodeId) {
                            setSelectedNodeId(err.nodeId);
                            setSelectedEdgeId(null);
                          } else if (err.edgeId) {
                            setSelectedEdgeId(err.edgeId);
                            setSelectedNodeId(null);
                          }
                        }}
                        className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-100 space-y-1 cursor-pointer hover:border-rose-400"
                      >
                        <div className="font-semibold flex items-center gap-1.5 text-rose-200">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                          <span>{err.title}</span>
                        </div>
                        <div className="text-[11px] text-rose-100/80 leading-relaxed">{err.detail}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}