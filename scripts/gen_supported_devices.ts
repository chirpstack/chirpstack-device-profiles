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
    else decode_symbol == ":warning:";

    let encode_symbol;
    if (test_data.encode_tests.total == 0) encode_symbol = ":x:";
    else if (test_data.encode_tests.passing === test_data.encode_tests.total)
      encode_symbol = ":white_check_mark:";
    else encode_symbol == ":warning:";
    return `Decode: ${decode_symbol} ${test_data.decode_tests.passing}/${test_data.decode_tests.total}, Encode: ${encode_symbol} ${test_data.encode_tests.passing}/${test_data.encode_tests.total}`;
  }
}
function renderCsv(data: LoRaWANDeviceData[]): string {
  return "";
}

async function testCodec(path: string): Promise<{
  decode_tests: { passing: number; total: number };
  encode_tests: { passing: number; total: number };
}> {
  return runTestsForCodec(path);
}
async function genSupportedDevices() {
  let result: {
    [index: string]: {
      codecs: {
        [index: string]: {
          decode_tests: { passing: number; total: number };
          encode_tests: { passing: number; total: number };
          has_metadata_file: string;
          has_downlink_schema_file: string;
          has_uplink_schema_file: string;
          devices: {
            [index: string]: {
              id: string;
              name: string;
              description: string;
            };
          };
        };
      };
    };
  } = {};
  let vendors: string[] = fs.readdirSync(ROOT_PATH);
  for (let i: number = 0; i < vendors.length; i++) {
    result[vendors[i]] = { codecs: {} };

    let codec_files = fs.readdirSync(`${ROOT_PATH}/${vendors[i]}/codecs`);
    let codecs: string[] = [];
    let codec_encode_tests: string[] = [];
    let codec_decode_tests: string[] = [];
    let codec_metadata_files: string[] = [];
    let codec_downlink_schema_files: string[] = [];
    let codec_uplink_schema_files: string[] = [];

    for (let entry of codec_files) {
      if (entry.startsWith("test_decode_")) {
        codec_decode_tests.push(entry);
      } else if (entry.startsWith("test_encode_")) {
        codec_encode_tests.push(entry);
      } else if (entry.endsWith(".metadata.json")) {
        codec_metadata_files.push(entry);
      } else if (entry.endsWith("js")) {
        codecs.push(entry);
      }
    }
    for (let codec of codecs) {
      let hasEncodeTestFile = codec_encode_tests.includes(
        `test_encode_${codec.substring(0, codec.length - 2)}json`,
      );
      let hasDecodeTestFile = codec_decode_tests.includes(
        `test_decode_${codec.substring(0, codec.length - 2)}json`,
      );
      let encodeTestCount = 0;
      let decodeTestCount = 0;
      // TODO: Run tests...
      let testResults = await runTests();

      if (hasEncodeTestFile) {
        let tests = JSON.parse(
          fs
            .readFileSync(
              `${ROOT_PATH}/${vendors[i]}/codecs/test_encode_${codec.substring(0, codec.length - 2)}json`,
            )
            .toString(),
        );
        encodeTestCount = tests.length;
      }
      if (hasDecodeTestFile) {
        let tests = JSON.parse(
          fs
            .readFileSync(
              `${ROOT_PATH}/${vendors[i]}/codecs/test_decode_${codec.substring(0, codec.length - 2)}json`,
            )
            .toString(),
        );
        decodeTestCount = tests.length;
      }

      let hasMetadataFile = codec_metadata_files.includes(
        `${codec.substring(0, codec.length - 2)}metadata.json`,
      );
      let hasDownlinkSchemaFile = codec_downlink_schema_files.includes(
        `${codec.substring(0, codec.length - 2)}downlink.schema.json`,
      );
      let hasUplinkSchemaFile = codec_uplink_schema_files.includes(
        `${codec.substring(0, codec.length - 2)}uplink.schema.json`,
      );
      result[vendors[i]]["codecs"][codec] = {
        decode_tests: {
          total: decodeTestCount,
          passing: testResults[codec].decode_tests,
        },
        encode_tests: {
          total: encodeTestCount,
          passing: testResults[codec].encode_tests,
        },
        has_metadata_file: hasMetadataFile ? ":white_check_mark" : "x",
        has_downlink_schema_file: hasDownlinkSchemaFile ? "white_check_mark" : "x",
        has_uplink_schema_file: hasUplinkSchemaFile ? "white_check_mark" : "x",
        devices: {},
      };
    }
    let devices = fs.readdirSync(`${ROOT_PATH}/${vendors[i]}/devices`);
    for (let device of devices) {
      let tomlValue = toml.parse(
        fs.readFileSync(`${ROOT_PATH}/${vendors[i]}/devices/${device}`).toString(),
      );
      // TODO: Handle multiple firmware versions with different decoders
      let codec;

      if (
        tomlValue.device.firmware.length != 0 &&
        Object.keys(tomlValue.device.firmware[0]).includes("codec")
      ) {
        codec = tomlValue.device.firmware[0].codec;
      } else {
        codec = "no-codec";
        if (!Object.keys(result[vendors[i]]["codecs"]).includes("no-codec")) {
          result[vendors[i]]["codecs"]["no-codec"] = {
            decode_tests: {
              passing: 0,
              total: 0,
            },
            encode_tests: {
              passing: 0,
              total: 0,
            },
            has_metadata_file: "",
            has_downlink_schema_file: "",
            has_uplink_schema_file: "",
            devices: {},
          };
        }
      }

      result[vendors[i]]["codecs"][codec]["devices"][device] = {
        id: tomlValue.device.id,
        name: tomlValue.device.name,
        description: tomlValue.device.description,
      };
    }
  }
  let table_array = [
    ["Vendor", "Codec", "Device", "Tests", "Metadata", "Downlink Schema", "Uplink Schema"],
  ];
  for (let [vendor_key, vendor_val] of Object.entries(result)) {
    for (let [codec_key, codec_val] of Object.entries(vendor_val.codecs)) {
      for (let [device_key, device_val] of Object.entries(codec_val.devices)) {
        let encode_test_icon;
        if (codec_val.encode_tests.passing == codec_val.encode_tests.total)
          encode_test_icon = ":white_check_mark:";
        else if (codec_val.encode_tests.passing == 0) encode_test_icon = ":x:";
        else encode_test_icon = ":warning:";

        let decode_test_icon;
        if (codec_val.decode_tests.passing == codec_val.decode_tests.total)
          decode_test_icon = ":white_check_mark:";
        else if (codec_val.decode_tests.passing == 0) decode_test_icon = ":x:";
        else decode_test_icon = ":warning:";

        let tests_string = `Encode: ${encode_test_icon} ${codec_val.encode_tests.passing}/${codec_val.encode_tests.total}, Decode: ${decode_test_icon} ${codec_val.decode_tests.passing}/${codec_val.decode_tests.total}`;
        table_array.push([
          vendor_key,
          codec_key,
          device_key,
          tests_string,
          codec_val.has_metadata_file,
          codec_val.has_downlink_schema_file,
          codec_val.has_uplink_schema_file,
        ]);
      }
    }
  }
  table_array.sort((a, b) => {
    if (a[0] < b[0]) return -1;
    if (a[0] > b[0]) return 1;
    if (a[1] < b[1]) return -1;
    if (a[1] > b[1]) return 1;
    if (a[2] < b[2]) return -1;
    if (a[2] > b[2]) return 1;
    return 0;
  });
  let resultTable = markdownTable(table_array, { align: ["l", "l", "l", "l", "c", "c", "c"] });
  fs.writeFileSync("./supported_devices.md", resultTable);
}
