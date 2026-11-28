# Master's Admissions Command Center

React component source for the India + international postgraduate admissions planner (2027–2028 intakes).

## Contents

- `src/MastersAdmissionsCommandCenter.jsx` — source component exported from the original Canvas implementation.

## Integration requirements

This component is **not a standalone web app**. The original Canvas host supplied these props:

- `data`: spreadsheet-range data used to populate the dashboard.
- `updateItem`, `deleteItem`, `insertItem`, `moveItem`: handlers for editing the underlying spreadsheet.
- `followLink`: host handler for opening linked resources.

The Google Sheets / Canvas host adapter and workbook are not included in this source export. No deployment or live Sheets API integration has been configured.

## Dependencies referenced by the component

- React
- d3
- lucide-react
- Tailwind CSS utility classes (for styling)

## Planning baseline

The source content was exported on 28 November 2026. Admissions dates and status labels are a planning snapshot; verify every live deadline on the relevant official exam or institution portal before acting.
