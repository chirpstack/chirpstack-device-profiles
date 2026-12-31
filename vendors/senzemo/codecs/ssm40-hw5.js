/*
  Senstick SSM40 HW 5.0 - FW 1.0

  Hardware 5.0 sends the sensor voltage first and the battery voltage second. Hardware
  4.0 (see ssm40.js) uses the same packet lengths with the two values swapped.
*/

function decodeUplink(input)
{
  const bytes = input.bytes;
  const port = input.fPort;

  // Alarm packet
  if ((port === 1) && (bytes.length === 1))
  {
    return {
      data: { Status: bytes[0] },
      warnings: [],
      errors: []
    };
  }

  // Data packet. Port 2 = release firmware, port 4 = debug firmware.
  // The status byte is only sent when a flag is set.
  if (((port === 2) || (port === 4)) && ((bytes.length === 4) || (bytes.length === 5)))
  {
    var offset = bytes.length - 4;
    var SensorVoltage = uint16(bytes, offset);

    return {
      data: {
        Status: offset ? bytes[0] : 0,
        BatteryVoltage: uint16(bytes, offset + 2),
        SensorVoltage: SensorVoltage,
        SoilMoisture: voltageToMoisture(SensorVoltage),
        VWC: voltageToVWC(SensorVoltage)
      },
      warnings: [],
      errors: []
    };
  }

  // Config packet
  if ((port === 3) && (bytes.length === 9))
  {
    return {
      data: {
        Status: bytes[0],
        SendPeriod: bytes[1],
        MoveThr: bytes[2],
        PacketConfirm: bytes[3],
        DataRate: bytes[4] & 0x0F,
        ADRon: Boolean(bytes[4] & 0x80),
        FamilyId: bytes[5],
        ProductId: bytes[6],
        HW: bytes[7] / 10,
        FW: bytes[8] / 10
      },
      warnings: [],
      errors: []
    };
  }

  return {
    data: {},
    warnings: [],
    errors: ["Unsupported FPort or packet length"]
  };
}

function uint16(bytes, i)
{
  return (bytes[i] << 8) | bytes[i + 1];
}

// Same conversion as hardware 4.0 (ssm40.js).
function voltageToMoisture (mV)
{
  var Vmax = 2876; // Max mV @ 100% = 2871-2882 mV
  var Vmin = 44; // Min mV @ 0% = 44 mV

  var SM = Math.round((mV - Vmin) * 100 / (Vmax - Vmin));

  if (SM > 100) SM = 100;
  else if (SM < 0) SM = 0;

  return (SM);
}

function voltageToVWC (mV)
{
  var Voltage = mV / 1000;
  var VWC_value = (2.8432 * Voltage * Voltage * Voltage) - (9.1993 * Voltage * Voltage) + (20.2553 * Voltage) - 4.1882;
  VWC_value = Math.round(VWC_value);

  if (VWC_value < 0) VWC_value = 0;

  return VWC_value;
}

// Downlink encoding is not implemented.
function encodeDownlink(input)
{
  return {
    bytes: [],
    warnings: [],
    errors: []
  };
}
