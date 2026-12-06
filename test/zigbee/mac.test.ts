import { describe, expect, it } from "vitest";
import {
    decodeMACFrameControl,
    decodeMACHeader,
    decodeMACPayload,
    encodeMACFrame,
    encodeMACFrameZigbee,
    MACFrameAddressMode,
    MACFrameType,
    MACFrameVersion,
    type MACHeader,
    type MACHeaderZigbee,
    ZigbeeMACConsts,
} from "../../src/zigbee/mac.js";

function computeCrc16CCITT(data: Buffer): number {
    let fcs = 0x0000;

    for (let i = 0; i < data.byteLength; i++) {
        const aByte = data[i];
        let q = (fcs ^ aByte) & 0x0f;
        fcs = (fcs >> 4) ^ (q * 0x1081);
        q = (fcs ^ (aByte >> 4)) & 0x0f;
        fcs = (fcs >> 4) ^ (q * 0x1081);
    }

    return fcs;
}

describe("MAC frame encoding max-length regression", () => {
    // 9-byte Zigbee short-to-short compressed-PAN MAC header + 2-byte FCS = 11 bytes overhead.
    // Payloads of 108..116 bytes produce 119..127 byte PHY frames (valid <= 127B IEEE 802.15.4 aMaxPHYPacketSize).
    const payloadLengths = [108, 110, 114, 116];

    it.each(payloadLengths)("encodeMACFrame encodes %i-byte payload up to 127B PHY frame with valid CRC16 FCS", (payloadLen) => {
        const header: MACHeader = {
            frameControl: {
                frameType: MACFrameType.DATA,
                securityEnabled: false,
                framePending: false,
                ackRequest: true,
                panIdCompression: true,
                seqNumSuppression: false,
                iePresent: false,
                destAddrMode: MACFrameAddressMode.SHORT,
                frameVersion: MACFrameVersion.V2003,
                sourceAddrMode: MACFrameAddressMode.SHORT,
            },
            sequenceNumber: 0x42,
            destinationPANId: 0x1a62,
            destination16: 0x1234,
            source16: 0x0000,
            fcs: 0,
        };
        const payload = Buffer.alloc(payloadLen, 0xab);

        const frame = encodeMACFrame(header, payload);

        expect(frame.byteLength).toStrictEqual(9 + payloadLen + ZigbeeMACConsts.FCS_LEN);
        expect(frame.byteLength).toBeLessThanOrEqual(ZigbeeMACConsts.FRAME_MAX_SIZE);

        const expectedFcs = computeCrc16CCITT(frame.subarray(0, frame.byteLength - 2));
        expect(frame.readUInt16LE(frame.byteLength - 2)).toStrictEqual(expectedFcs);

        const [fcf, fcfOffset] = decodeMACFrameControl(frame, 0);
        const [decodedHeader, headerOffset] = decodeMACHeader(frame, fcfOffset, fcf);
        const decodedPayload = decodeMACPayload(frame, headerOffset, fcf, decodedHeader);

        expect(decodedPayload).toStrictEqual(payload);
        expect(decodedHeader.fcs).toStrictEqual(expectedFcs);
    });

    it.each(payloadLengths)("encodeMACFrameZigbee encodes %i-byte payload up to 127B PHY frame with valid CRC16 FCS", (payloadLen) => {
        const header: MACHeaderZigbee = {
            frameControl: {
                frameType: MACFrameType.DATA,
                securityEnabled: false,
                framePending: false,
                ackRequest: true,
                panIdCompression: true,
                seqNumSuppression: false,
                iePresent: false,
                destAddrMode: MACFrameAddressMode.SHORT,
                frameVersion: MACFrameVersion.V2003,
                sourceAddrMode: MACFrameAddressMode.SHORT,
            },
            sequenceNumber: 0x55,
            destinationPANId: 0x1a62,
            destination16: 0x5678,
            source16: 0x0000,
            fcs: 0,
        };
        const payload = Buffer.alloc(payloadLen, 0xcd);

        const frame = encodeMACFrameZigbee(header, payload);

        expect(frame.byteLength).toStrictEqual(9 + payloadLen + ZigbeeMACConsts.FCS_LEN);
        expect(frame.byteLength).toBeLessThanOrEqual(ZigbeeMACConsts.FRAME_MAX_SIZE);

        const expectedFcs = computeCrc16CCITT(frame.subarray(0, frame.byteLength - 2));
        expect(frame.readUInt16LE(frame.byteLength - 2)).toStrictEqual(expectedFcs);

        const [fcf, fcfOffset] = decodeMACFrameControl(frame, 0);
        const [decodedHeader, headerOffset] = decodeMACHeader(frame, fcfOffset, fcf);
        const decodedPayload = decodeMACPayload(frame, headerOffset, fcf, decodedHeader);

        expect(decodedPayload).toStrictEqual(payload);
        expect(decodedHeader.fcs).toStrictEqual(expectedFcs);
    });
});
