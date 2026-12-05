# Google Sheets Live Sync Setup (2 Minutes, Zero OAuth)

1. Open a new or existing **Google Sheet** with two tabs named **`Leads`** and **`Appointments`**.
2. Click **Extensions → Apps Script**, paste this script, and save:

```javascript
function doPost(e) {
  const data = JSON.parse(e.postData.contents);
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  function writeTab(name, rows, cols) {
    let sheet = ss.getSheetByName(name) || ss.insertSheet(name);
    sheet.clearContents();
    sheet.appendRow(cols);
    rows.forEach(r => sheet.appendRow(cols.map(c => r[c] || "")));
  }

  writeTab("Leads", data.leads || [], ["id", "name", "phone", "language", "property_type", "service_needed", "location", "budget_range", "status", "updated_at"]);
  writeTab("Appointments", data.appointments || [], ["id", "customer_name", "phone", "visit_type", "location", "service_needed", "scheduled_date", "scheduled_time", "status", "notes"]);

  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}
```

3. Click **Deploy → New deployment → Web app** (Execute as: **Me**, Who has access: **Anyone**), copy the **Web app URL**, and paste it into the **Leads CRM → Google Sheets Sync** bar in the Admin Panel!
