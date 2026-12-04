# Vercel deployment recovery

These partial source snapshots capture two KusinaFlow deployments from December 3, 2026. This branch retains the original repository files at its root. The files in this folder are a recovery archive and do not make this branch an exact or deployable copy of either release.

| Snapshot | Vercel deployment | Recovery |
| --- | --- | --- |
| [current](./current) | `dpl_H4nUg82k3SdSHgvogVnpp5V4yYT1` | 26 of 40 files byte-for-byte verified |
| [before](./before) | `dpl_7E5K3Ln5YsFhDACqWzzcxPhg5Mw1` | 25 of 37 files byte-for-byte verified |

The current release includes the redesigned Insights dashboard and EN/FIL switch. The earlier release preserves the KusinaFlow theme and logo from before those two changes.

[Manifest](./manifest.json) lists every original source file and its Vercel SHA-1. A file marked `recovered: false` still needs to be restored from authorized source access. Publishing this archive does not require a database export or environment credentials.

The synchronization commit skips the Vercel build. Production continues to use the existing Vercel deployment until the missing files can be recovered.
