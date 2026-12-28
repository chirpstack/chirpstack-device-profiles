import * as fs from "fs";
import * as toml from "toml";
import { markdownTable } from "markdown-table";
import { runTestsForCodec } from "../test/test.ts";

const ROOT_PATH = "./vendors";
const NO_CODEC_STR = "no-codec";
const NO_CODEC_DATA: LoRaWANCodecData = {
  decode_tests: { passing: 0, total: 0 },
  encode_tests: { passing: 0, total: 0 },
  has_metadata_file: "",
  has_downlink_schema_file: "",
  has_uplink_schema_file: "",
};

type LoRaWANDeviceData = {
  vendor: string;
  device: string;
  codec: string;
  has_metadata_file: string;
  has_downlink_schema_file: string;
  has_uplink_schema_file: string;
  decode_tests: {
    passing: number;
    total: number;
  };
  encode_tests: {
    passing: number;
    total: number;
  };
};
type LoRaWANCodecData = {
  decode_tests: { passing: number; total: number };
  encode_tests: { passing: number; total: number };
  has_metadata_file: string;
  has_downlink_schema_file: string;
  has_uplink_schema_file: string;
};

genSupportedDevices2();
async function genSupportedDevices2() {
  const vendors: string[] = fs.readdirSync(ROOT_PATH);
  let result: LoRaWANDeviceData[] = [];
  for (let vendor of vendors) {
    const devices: string[] = fs.readdirSync(`${ROOT_PATH}/${vendor}/devices`);
    const codec_cache: {
      [index: string]: LoRaWANCodecData;
    } = {};
    for (let device of devices) {
      // TODO: Validate toml schema
      const device_data = toml.parse(
        fs.readFileSync(`${ROOT_PATH}/${vendor}/devices/${device}`).toString(),
      );
      let codec: string;
      if (device_data.device.firmware.length == 0) {
        codec = NO_CODEC_STR;
      } else {
        codec = device_data.device.firmware[0].codec;
      }

      let codec_data: {
        decode_tests: { passing: number; total: number };
        encode_tests: { passing: number; total: number };
        has_metadata_file: string;
        has_downlink_schema_file: string;
        has_uplink_schema_file: string;
      };
      if (codec == NO_CODEC_STR) {
        codec_data = NO_CODEC_DATA;
      } else if (codec in codec_cache) {
        codec_data = codec_cache[codec];
      } else {
        codec_data = codec_cache[codec] = await getCodecData(
          `${ROOT_PATH}/${vendor}/codecs/${codec}`,
        );
      }
      console.log(codec_data);
      result.push({
        vendor: vendor,
        device: device,
        codec: codec,
        has_metadata_file: codec_data.has_metadata_file,
        has_downlink_schema_file: codec_data.has_downlink_schema_file,
        has_uplink_schema_file: codec_data.has_uplink_schema_file,
        decode_tests: codec_data.decode_tests,
        encode_tests: codec_data.encode_tests,
      });
    }
  }
  fs.writeFileSync(`./supported_devices.md`, renderMarkdown(result));
}
async function getCodecData(path: string): Promise<{
  decode_tests: { passing: number; total: number };
  encode_tests: { passing: number; total: number };
  has_metadata_file: string;
  has_downlink_schema_file: string;
  has_uplink_schema_file: string;
}> {
  // const data = JSON.parse(fs.readFileSync(path).toString())
  const has_metadata_file: boolean = fs.existsSync(
    `${path.substring(0, path.length - 2)}metadata.json`,
  );
  const has_downlink_schema_file: boolean = fs.existsSync(
    `${path.substring(0, path.length - 2)}downlink.schema.json`,
  );
  const has_uplink_schema_file: boolean = fs.existsSync(
    `${path.substring(0, path.length - 2)}uplink.schema.json`,
  );
  const test_res: {
    decode_tests: {
      passing: number;
      total: number;
    };
    encode_tests: {
      passing: number;
      total: number;
    };
  } = await testCodec(path);
  return {
    decode_tests: test_res.decode_tests,
    encode_tests: test_res.encode_tests,
    has_metadata_file: has_metadata_file ? ":white_check_mark:" : ":x:",
    has_downlink_schema_file: has_downlink_schema_file ? ":white_check_mark:" : ":x:",
    has_uplink_schema_file: has_uplink_schema_file ? ":white_check_mark:" : ":x:",
  };
}
function renderMarkdown(data: LoRaWANDeviceData[]): string {
  return markdownTable([
    ["Vendor", "Codec", "Device", "Tests", "Metadata", "Downlink Schema", "Uplink Schema"],
    ...data.map((e) => {
      return [
        e.vendor,
        e.codec,
        e.device,
        renderTestString({ decode_tests: e.decode_tests, encode_tests: e.encode_tests }),
        e.has_metadata_file,
        e.has_downlink_schema_file,
        e.has_uplink_schema_file,
      ];
    }),
  ]);
  function renderTestString(test_data: {
    decode_tests: { passing: number; total: number };
    encode_tests: { passing: number; total: number };
  }): string {
    let decode_symbol;
    if (test_data.decode_tests.total === 0) decode_symbol = ":x:";
    else if (test_data.decode_tests.passing === test_data.decode_tests.total)
      decode_symbol = ":white_check_mark:";
    else decode_symbol = ":warning:";

    let encode_symbol;
    if (test_data.encode_tests.total == 0) encode_symbol = ":x:";
    else if (test_data.encode_tests.passing === test_data.encode_tests.total)
      encode_symbol = ":white_check_mark:";
    else encode_symbol = ":warning:";
    return `Decode: ${decode_symbol} ${test_data.decode_tests.passing}/${test_data.decode_tests.total}, Encode: ${encode_symbol} ${test_data.encode_tests.passing}/${test_data.encode_tests.total}`;
  }
}
// TODO: render supported_devices.csv if appropriate
function renderCsv(data: LoRaWANDeviceData[]): string {
  return "";
}

async function testCodec(path: string): Promise<{
  decode_tests: { passing: number; total: number };
  encode_tests: { passing: number; total: number };
}> {
  return runTestsForCodec(path);
}
