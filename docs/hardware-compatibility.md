# Hardware compatibility

**Status: connected to one real machine, a Merach Q1S, from Chrome or Edge on Windows (26 December 2026).** The first attempt was refused and a later one worked. Its readings have not been compared with the machine's own display yet. The parser has also been run against packets recorded from another Q1S. Everything else comes from specifications, browser documentation and simulated devices.

## Rowing machines
| Machine | Support | Notes |
|---------|---------|-------|
| Any rower advertising FTMS (`0x1826`) with Rower Data | Expected to work | Fields vary by maker; the Device Lab shows which arrive |
| **Merach Q1S** (advertises as `MRK-CRYDN-xxxx`) | Connects; readings still to be compared | See below |
| Concept2 PM5 | Experimental | Own protocol; byte layout comes from third-party code. If the monitor also offers FTMS, FTMS is used |
| Rowers with a private app-only protocol | Not supported | Export a Device Lab report; an adapter can be written from it |
| Machines that only send data after a control command | Not supported | RowQuest never sends commands. Starting a workout on the machine's own console usually starts the data |
| Heart rate straps and watches broadcasting `0x180D` | Expected to work | Connect separately |

## Merach Q1S
Merach's manual says to connect other apps through FTMS and to look for `MRK-CRYDN-xxxx`. A log shared by an owner ([qdomyos-zwift issue 4898](https://github.com/cagnulein/qdomyos-zwift/issues/4898)) shows what it sends, about once a second:

| Value | Sent | Notes |
|-------|------|-------|
| Stroke count | Yes, within a second | |
| Stroke rate | Yes, in whole strokes | Averaged over three strokes from zero, so the first three after a rest read too low and are not used |
| Average stroke rate | Yes | |
| Distance | Yes | Counts in steps of 10 m |
| Live pace | Yes, wrong by a factor of 2 | RowQuest corrects it, and keeps checking it against distance |
| Average pace, power, average power, elapsed time | Yes | Pace and power follow stroke rate alone: they are identical at the lowest and highest resistance |
| Resistance | Always 0, also in Merach's own channel (knob tested on a second Q1S, 27 December 2026) | Shown as not available; the knob cannot steer |
| Heart rate | 0 without a sensor | Connect a strap separately |

The version with a small monitor runs on two AAA batteries, has no Bluetooth button, and switches off after 4 minutes without rowing (Merach manual). It cannot be found or connected while it is off, or while another app holds the connection.

**Knob test:** Connect, then **Start the knob test**, checks whether a particular machine sends its resistance knob, in the standard data or in Merach's own channel (`0xFFF0`), which is only listened to.

Several Q1S versions exist, so another firmware may differ. Close the MERACH app before connecting.

## Browsers
| Platform | Works | Notes |
|----------|-------|-------|
| Windows 10 (1703) or later, macOS, ChromeOS | Chrome, Edge | |
| Android | Chrome, Edge, Samsung Internet | Turn on Bluetooth, and Location if the chooser stays empty |
| Linux | Behind a flag | `chrome://flags/#enable-experimental-web-platform-features` |
| iPhone, iPad | Not in Safari or Chrome | Bluefy or WebBLE, third-party browsers, provide Web Bluetooth; untested here |
| Firefox, Safari | No | Demo rower still works |

Web Bluetooth also needs:
- **A secure address:** `https://` or `http://localhost`. A plain `http://192.168...` address will not work, so to use a phone, host the `dist` folder on any static HTTPS host.
- **The browser's own device chooser.** Web pages cannot list nearby devices themselves, and Chrome does not reliably offer silent reconnection after a page reload (`getDevices` is still behind a flag).
- **Its own tab.** Inside another site's frame, including a hosted claude.ai preview, browsers block Bluetooth. Only the demo rower works there.
- **One connection at a time:** close the manufacturer's app first. Most rowers accept only one.

## Using an iPad
1. Check the rower on a computer first, in Chrome or Edge.
2. Host RowQuest on an `https://` address (see the README).
3. Install a Bluetooth browser such as Bluefy and open that address in it. Allow Bluetooth when asked.
4. Connect from RowQuest, not from the iPad's Bluetooth settings.

Automated tests run the game in WebKit, the engine behind iPad browsers, with a fake rower that has limited Bluetooth features. **Neither Bluefy nor a real iPad has been tested.** Progress stays in the browser it was made in, and iPadOS may clear it if the browser goes unused for a long time, so export sessions you want to keep.

## If iPhone support matters: native alternative
Wrap the same build with Capacitor and a Bluetooth LE plugin such as `@capacitor-community/bluetooth-le`. Only a new implementation of the `RowerLink` port is needed; protocols, engine and UI stay as they are.

## Hardware test checklist
1. Close the maker's app. Open RowQuest in Chrome or Edge. Go to Device Lab and press Connect.
2. If the rower is missing, tick "Show every Bluetooth device".
3. Row ten strokes. Compare stroke rate, distance and pace with the machine's console.
4. Stop for 15 seconds. The app should say it is waiting for strokes, and stay connected.
5. Switch the machine off. A running game should pause. Switch it on again; it should reconnect.
6. Press "Copy report" and keep the result with the machine's model and firmware.
