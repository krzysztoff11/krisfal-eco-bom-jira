# ECO & BOM Revision Control for Jira (Lightweight Hardware PLM on Atlassian Forge)

> **Zero-Egress | Runs on Atlassian Forge | Zero-PII**
> Open-source hardware BOM CSV templates (`KiCad`, `Altium`, `SolidWorks`, `Excel`) and documentation for **ECO & BOM Revision Control for Jira** by **KrisFal Tools**.

## Why Hardware & IoT Teams Use Jira as a Lightweight PLM

Hardware, robotics, electronics, and IoT teams already track engineering sprints and release blockers in Jira—but traditional PLM suites (Arena, Windchill, Agile) cost **$30,000–$100,000/year** and take months to roll out.

**ECO & BOM Revision Control for Jira** brings structured hardware change control directly into Jira Cloud:

- **ECR → ECO → ECN Lifecycle:** Track Class I (Form/Fit/Function) vs Class II changes, affected assembly SKUs, stock disposition (`Cut-in`, `Use As Is`, `Rework`, `Scrap`), and engineering justification.
- **BOM Revision Diff & Cost Delta:** Paste CSV BOMs from KiCad, Altium, SolidWorks, or Excel and automatically compare `Rev A → Rev B` (added, removed, modified parts, exact `$ / %` BOM cost delta, and `NRND` / `Obsolete` part risk flags).
- **Multi-Discipline Sign-Off Matrix:** Require approvals from Electrical (EE), Mechanical (ME), Firmware (FW), Quality (QA), Manufacturing (MFG), and Supply Chain (SCM) before locking.
- **Tamper-Evident SHA-256 ECN Lock:** Once all required gates pass, lock the ECN into a read-only audit record with a deterministic SHA-256 digest and spawn the next revision (`Rev C`) cleanly.
- **Project-Wide ECO Register & Part Where-Used Lookup:** Search any MPN across your Jira project to immediately see every affected assembly and revision.

## Ready-to-Use Sample BOM CSV Templates

Try the app in 10 seconds with our sample IoT Controller PCB BOMs included in this repository:

- [`templates/sample-bom-rev-a.csv`](templates/sample-bom-rev-a.csv) — Baseline Rev A (includes an `NRND` buck converter)
- [`templates/sample-bom-rev-b.csv`](templates/sample-bom-rev-b.csv) — Proposed Rev B (drop-in replacement, ESD protection diodes, IP67 enclosure upgrade)

## Documentation, Privacy & Security

- **Privacy Policy, EULA & Zero-Egress Security Statement:** `https://krzysztoff11.github.io/krisfal-eco-bom-jira/`
- **Support:** `krzysztoff11.kf@gmail.com`
- **Publisher:** KrisFal Tools (`KRIS FAL LTD`, UK)
