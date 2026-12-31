/* SENZEMO SRM10 HW 2.0 / FW 1.0 — The Things Stack uplink formatter. */

// Provisional millimeters per pulse. Set this after measuring the actual gauge.
var RAIN_MM_PER_PULSE = 0.2;

function decodeUplink(input)
{
    input = input || {};
    var bytes = input.bytes || [];
    var port = input.fPort;

    function readUint16BE(index)
    {
        return bytes[index] * 0x100 + bytes[index + 1];
    }

    function readUint24BE(index)
    {
        return bytes[index] * 0x10000 + readUint16BE(index + 1);
    }

    function readUint32BE(index)
    {
        return readUint16BE(index) * 0x10000 + readUint16BE(index + 2);
    }

    function pulsesToMm(pulses)
    {
        // Scale by the configured decimal resolution without fixed-place rounding.
        var parts = String(RAIN_MM_PER_PULSE).split("e");
        var digits = parts[0].split(".");
        var decimalPlaces = (digits[1] || "").length - Number(parts[1] || 0);
        return (pulses * Number(digits.join(""))) / Math.pow(10, decimalPlaces);
    }

    function result(data, errors)
    {
        return {
            data: data,
            warnings: port == 4 ? ["RTT FIRMWARE"] : [],
            errors: errors || []
        };
    }

    function error(message)
    {
        return result({}, [message]);
    }

    if (typeof bytes !== "object" || typeof bytes.length !== "number" ||
        bytes.length < 0 || bytes.length % 1 !== 0)
    {
        return error("Invalid payload bytes: expected an array of bytes");
    }

    for (var i = 0; i < bytes.length; i++)
    {
        var value = bytes[i];
        if (typeof value !== "number" || value < 0 || value > 255 || value % 1 !== 0)
        {
            return error("Invalid payload byte at index " + i + ": expected an integer from 0 to 255");
        }
    }

    if (port == 1)
    {
        if (bytes.length != 1)
        {
            return error("Invalid alarm payload length: " + bytes.length + " bytes");
        }

        return result({ Status: bytes[0] });
    }

    // SendJoinData uses port 2 for its one-byte application probe.
    if (port == 2 && bytes.length == 1 && bytes[0] == 0)
    {
        return result({ JoinProbe: true });
    }

    if (port == 2 || port == 4)
    {
        if (bytes.length != 10 && bytes.length != 11 && bytes.length != 22 && bytes.length != 23)
        {
            return error("Invalid data payload length: " + bytes.length + " bytes");
        }

        var offset = bytes.length % 2;
        var interval = readUint16BE(offset);
        var event = readUint16BE(offset + 2);
        var total = readUint32BE(offset + 4);
        var data = {
            Status: offset ? bytes[0] : 0,
            RainIntervalPulses: interval,
            RainEventPulses: event,
            RainTotalPulses: total,
            RainIntervalMm: pulsesToMm(interval),
            RainEventMm: pulsesToMm(event),
            RainTotalMm: pulsesToMm(total),
            BatteryLevel: readUint16BE(offset + 8)
        };

        var history = offset + 10;
        if (bytes.length > history)
        {
            var historicalInterval = readUint16BE(history + 4);
            var historicalTotal = readUint32BE(history + 6);
            data.Logging = {
                FCnt: readUint24BE(history),
                Status: bytes[history + 3],
                RainIntervalPulses: historicalInterval,
                RainTotalPulses: historicalTotal,
                RainIntervalMm: pulsesToMm(historicalInterval),
                RainTotalMm: pulsesToMm(historicalTotal),
                BatteryLevel: readUint16BE(history + 10)
            };
        }

        return result(data);
    }

    if (port == 3)
    {
        if (bytes.length != 9)
        {
            return error("Invalid config payload length: " + bytes.length + " bytes");
        }

        var dataRatePlusADR = bytes[4];
        return result({
            Status: bytes[0],
            SendPeriod: bytes[1],
            MoveThr: bytes[2],
            PacketConfirm: bytes[3],
            DataRate: dataRatePlusADR & 0x0F,
            ADRon: Boolean(dataRatePlusADR & 0x80),
            FamilyId: bytes[5],
            ProductId: bytes[6],
            HW: bytes[7] / 10,
            FW: bytes[8] / 10
        });
    }

    return error("Unsupported FPort: " + port + ", payload length: " + bytes.length + " bytes");
}

// --- ChirpStack adapter. Everything above is the unmodified TTN decoder. ---

// Downlink encoding is not implemented.
function encodeDownlink(input)
{
  return {
    bytes: [],
    warnings: [],
    errors: []
  };
}
