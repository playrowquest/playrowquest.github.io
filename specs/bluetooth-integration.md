# Bluetooth integration

## Sources
- Rower Data field order and types: Bluetooth SIG GATT definition of `0x2AD1`.
- Platform support: Web Bluetooth CG implementation status, caniuse.
- Concept2 PM5 offsets: open-source `ergarcade/pm5-base`, **not** checked against Concept2's own document or a real monitor. The adapter is marked experimental for that reason.

## Services used
| Service | Characteristic | Use |
|---------|----------------|-----|
| FTMS `0x1826` | Rower Data `0x2AD1` | live telemetry (notify) |
| Heart Rate `0x180D` | Measurement `0x2A37` | external monitor (notify) |
| Concept2 `CE060030` | `CE060031`, `32`, `33`, `35`, `36` | PM5 telemetry (notify, experimental) |
| Battery `0x180F`, Device Information `0x180A` | | listed in the Device Lab |

The FTMS Control Point `0x2AD9` is never used. The app never writes a characteristic. (Subscribing makes the browser set the standard notification descriptor; that is not a machine command.)

## Rower Data `0x2AD1`
Little-endian. A `uint16` of flags, then the fields that are present, in this order:

| Bit | Field | Type | Unit |
|-----|-------|------|------|
| 0 = **0** | Stroke rate, stroke count | u8, u16 | 0.5 spm, count |
| 1 | Average stroke rate | u8 | 0.5 spm |
| 2 | Total distance | u24 | m |
| 3 | Instantaneous pace | u16 | s / 500 m |
| 4 | Average pace | u16 | s / 500 m |
| 5 | Instantaneous power | s16 | W |
| 6 | Average power | s16 | W |
| 7 | Resistance level | s16 or u8 | unitless |
| 8 | Energy: total, per hour, per minute | u16, u16, u8 | kcal |
| 9 | Heart rate | u8 | bpm |
| 10 | Metabolic equivalent | u8 | 0.1 |
| 11 | Elapsed time | u16 | s |
| 12 | Remaining time | u16 | s |

Pitfalls handled:
- Bit 0 is inverted: stroke fields are present when it is **0**.
- Resistance is 2 bytes in the original definition and 1 byte in FTMS 1.0.1. The parser chooses by packet length and falls back to 2 bytes.
- One record may be split over several notifications, so frames are merged, not replaced.
- Truncated packets keep the fields that did arrive and raise a warning.
- `0` or `65535` pace, `0` or `255` heart rate mean "no reading", not zero.

## Connection lifecycle
```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> requesting: user presses Connect
  requesting --> idle: chooser cancelled
  requesting --> connecting: device picked
  connecting --> discovering: GATT connected
  discovering --> streaming: subscribed
  discovering --> failed: no supported service
  connecting --> connecting: no answer, up to 5 tries
  connecting --> failed: error
  streaming --> reconnecting: link lost
  reconnecting --> discovering: GATT connected
  reconnecting --> failed: 5 attempts used
  streaming --> idle: user disconnects
  reconnecting --> idle: user disconnects
  failed --> requesting: try again
```
Reconnect waits 1, 2, 4, 8 and 8 seconds. Silence on an open link is **not** a disconnection: many rowers stop notifying when nobody rows. It shows as "waiting for strokes".

## Telemetry pipeline
```mermaid
flowchart LR
  M[Rowing machine] --> A{Device adapter}
  S[Simulated rower<br/>encodes real FTMS bytes] --> A
  A -->|frame| H[TelemetryHub]
  HR[Heart rate monitor] --> H
  H -->|merge, expire after 6 s| N[Readings with source]
  N -->|only if missing| E[Estimates, labelled]
  N --> G[Game engine]
  E --> G
  N --> D[Dashboard and recorder]
  E --> D
```

## Machine faults
`src/domain/bluetooth/quirks.ts` lists known faults by advertised name. A machine whose rate climbs from zero after a rest has its first strokes timed from the stroke count instead. For live pace, the correction is also derived: distance claimed by pace is compared with the distance counter over at least 30 m and 12 s, and a ratio near 2 or near 1 sets the factor.

## Estimates
Used only when the machine sends no value, and always shown with "est.":
- pace from the change in measured distance;
- stroke rate from the change in stroke count;
- power from pace, `2.8 / (pace / 500)^3`, the Concept2 convention;
- distance from pace over time.

## Adding a manufacturer
Implement `RowerProtocol` (`src/domain/bluetooth/protocol.ts`): its service, its characteristics and a pure `parse` function. Add it to `PROTOCOLS`. Nothing else changes.
