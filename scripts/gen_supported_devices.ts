import * as fs from 'fs'
import * as toml from 'toml'
import { markdownTable } from 'markdown-table'
const ROOT_PATH = './vendors'
genSupportedDevices();
function genSupportedDevices() {
	let result: {
		[index: string]: {
			codecs: {
				[index: string]: {
					decode_tests: { passing: number, total: number },
					encode_tests: { passing: number, total: number },
					devices: {
						[index: string]: {
							id: string,
							name: string,
							description: string
						}
					}
				}
			}
		}
	} = {}
	let vendors: string[] = fs.readdirSync(ROOT_PATH)
	for (let i: number = 0; i < vendors.length; i++) {
		result[vendors[i]] = { codecs: {} };

		let codec_files = fs.readdirSync(`${ROOT_PATH}/${vendors[i]}/codecs`)
		let codecs: string[] = []
		let codec_encode_tests = []
		let codec_decode_tests = []
		for (let entry of codec_files) {
			if (entry.startsWith('test_decode_')) {
				codec_decode_tests.push(entry)
			} else if (entry.startsWith('test_encode_')) {
				codec_encode_tests.push(entry)
			} else if (entry.endsWith('js')) {
				codecs.push(entry)
			}
		}
		for (let codec of codecs) {
			let hasEncodeTestFile = codec_encode_tests.includes(
				`test_encode_${codec.substring(0, codec.length - 2)}json`
			)
			let hasDecodeTestFile = codec_decode_tests.includes(
				`test_decode_${codec.substring(0, codec.length - 2)}json`
			)
			let encodeTestCount = 0;
			let decodeTestCount = 0;
			// TODO: Run tests...

			if (hasEncodeTestFile) {
				let tests = JSON.parse(fs.readFileSync(`${ROOT_PATH}/${vendors[i]}/codecs/test_encode_${codec.substring(0, codec.length - 2)}json`).toString())
				console.log(tests)
				encodeTestCount = tests.length
			}
			if (hasDecodeTestFile) {
				let tests = JSON.parse(fs.readFileSync(`${ROOT_PATH}/${vendors[i]}/codecs/test_decode_${codec.substring(0, codec.length - 2)}json`).toString())
				console.log(tests)
				decodeTestCount = tests.length
			}
			result[vendors[i]]['codecs'][codec] = {
				decode_tests: {
					total: decodeTestCount, passing: 0
				},
				encode_tests: {
					total: encodeTestCount, passing: 0
				},
				devices: {}
			};
		}
		let devices = fs.readdirSync(`${ROOT_PATH}/${vendors[i]}/devices`)
		for (let device of devices) {
			let tomlValue = toml.parse(fs.readFileSync(`${ROOT_PATH}/${vendors[i]}/devices/${device}`).toString())
			console.log(tomlValue.device);
			// TODO: Handle multiple firmware versions with different decoders
			console.log(tomlValue.device.firmware[0])
			let codec;

			if (
				tomlValue.device.firmware.length != 0
				&& Object.keys(tomlValue.device.firmware[0]).includes('codec')
			) {
				codec = tomlValue.device.firmware[0].codec
			} else {
				codec = 'no-codec'
				if (!Object.keys(result[vendors[i]]['codecs']).includes('no-codec')) {
					result[vendors[i]]['codecs']['no-codec'] = {
						decode_tests: {
							passing: 0,
							total: 0
						},
						encode_tests: {
							passing: 0,
							total: 0
						},
						devices: {}
					}
				}
			}

			result[vendors[i]]['codecs'][codec]['devices'][device] = {
				id: tomlValue.device.id,
				name: tomlValue.device.name,
				description: tomlValue.device.description
			}

		}
	}
	let json_result = JSON.stringify(result, null, 2)
	let table_array = [['Vendor', 'Codec', 'Device', 'Tests', 'Metadata', 'Schema']]
	for (let [vendor_key, vendor_val] of Object.entries(result)) {
		for (let [codec_key, codec_val] of Object.entries(vendor_val.codecs)) {
			for (let [device_key, device_val] of Object.entries(codec_val.devices)) {
				let tests_string = `Encode: ${codec_val.encode_tests.passing}/${codec_val.encode_tests.total}, Decode: ${codec_val.decode_tests.passing}/${codec_val.decode_tests.total}`
				table_array.push([vendor_key, codec_key, device_key, tests_string])
			}
		}
	}
	table_array.sort((a, b) => {
		if (a[0] < b[0]) return -1
		if (a[0] > b[0]) return 1
		if (a[1] < b[1]) return -1
		if (a[1] > b[1]) return 1
		if (a[2] < b[2]) return -1
		if (a[2] > b[2]) return 1
		return 0

	})
	let resultTable = markdownTable(table_array)
	fs.writeFileSync('./supported_devices.md', resultTable)
	console.log(result)
	console.log(json_result)
}
