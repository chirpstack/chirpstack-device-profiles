/*
  Senstick STO10 HW 1.0 - FW 3.x

  Firmware 3.x reports the battery as uint16 mV; firmware 1.x and 2.x use a single
  byte (see sto10.js). A 4-byte data packet is valid in both formats with a different
  meaning, so the two cannot share one codec.
*/

function decodeUplink(input)
{
  const bytes = input.bytes;
  const port = input.fPort;

  // Alarm packet
  if ((port === 1) && (bytes.length === 1))
  {
    return {
      data: { Status: bitsToMsg(bytes[0]) },
      warnings: [],
      errors: []
    };
  }

  // Data packet. Port 2 = release firmware, port 4 = debug firmware.
  // [status] + temperature + battery, optionally followed by a retransmitted record.
  // The status byte is only sent when a flag is set.
  if (((port === 2) || (port === 4)) && ([4, 5, 12, 13].indexOf(bytes.length) !== -1))
  {
    var offset = ((bytes.length === 5) || (bytes.length === 13)) ? 1 : 0;

    var data = {
      Status: bitsToMsg(offset ? bytes[0] : 0),
      Temperature: int16(bytes, offset) / 100,
      BatteryLevel: uint16(bytes, offset + 2)
    };

    if (bytes.length >= 12)
    {
      var log = offset + 4;

      data.Logging = {
        FCnt: (bytes[log] << 16) | uint16(bytes, log + 1),
        Status: bitsToMsg(bytes[log + 3]),
        Temperature: int16(bytes, log + 4) / 100,
        BatteryLevel: uint16(bytes, log + 6)
      };
    }

    return {
      data: data,
      warnings: [],
      errors: []
    };
  }

  // Config packet
  if ((port === 3) && (bytes.length === 9))
  {
    return {
      data: {
        Status: bitsToMsg(bytes[0]),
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

function int16(bytes, i)
{
  return (uint16(bytes, i) << 16) >> 16;
}

function bitsToMsg(status)
{
  var flags = [
    "Movement Detected Packet",
    "Movement Detected Confirmed",
    "Accelerometer Failure",
    "Temperature Sensor Failure",
    "NFC IC Failure",
    "EUI IC Failure",
    "Wrong Battery",
    "Unknown (bit 7)"
  ];

  if (status === 0)
  {
    return "OK";
  }

  return flags.filter(function (flag, bit)
  {
    return (status >> bit) & 1;
  }).join(", ");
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
