/**
 * COWS Cold Brew — order intake endpoint
 * 1) Run setupCowsOrders() once from the Apps Script editor.
 * 2) Deploy as Web app: Execute as Me; Who has access: Anyone.
 * 3) Copy the /exec URL into ORDER_ENDPOINT in index.html.
 */
const CONFIG = {
  NOTIFY_EMAIL: "moobrewcows@gmail.com",
  TIMEZONE: "Asia/Ho_Chi_Minh",
  ORDERS_TAB: "Orders",
  PRODUCTS_TAB: "Products"
};

function setupCowsOrders() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty("COWS_SPREADSHEET_ID");
  let ss;
  if (id) {
    ss = SpreadsheetApp.openById(id);
  } else {
    ss = SpreadsheetApp.create("COWS Cold Brew — Quản lý đơn hàng");
    id = ss.getId();
    props.setProperty("COWS_SPREADSHEET_ID", id);
  }

  let orders = ss.getSheetByName(CONFIG.ORDERS_TAB) || ss.insertSheet(CONFIG.ORDERS_TAB);
  if (orders.getLastRow() === 0) {
    orders.appendRow(["Mã đơn", "Thời gian đặt", "Họ tên", "Số điện thoại", "Email", "Địa chỉ", "Ngày nhận", "Sản phẩm (snapshot)", "Tổng tiền", "Thanh toán", "Ghi chú", "Trạng thái"]);
    orders.setFrozenRows(1);
  }

  let products = ss.getSheetByName(CONFIG.PRODUCTS_TAB) || ss.insertSheet(CONFIG.PRODUCTS_TAB);
  if (products.getLastRow() === 0) {
    products.appendRow(["Product ID", "Tên sản phẩm", "Đơn giá (VND)", "Đang bán"]);
    products.appendRow(["p1", "Cows Cóc Muối Ớt", 65000, true]);
    products.appendRow(["p2", "Cows Sữa", 60000, true]);
    products.appendRow(["p3", "Cows Nhiệt Đới", 65000, true]);
    products.setFrozenRows(1);
  }

  orders.getRange(1, 1, 1, 12).setFontWeight("bold").setBackground("#172b42").setFontColor("#ffffff");
  products.getRange(1, 1, 1, 4).setFontWeight("bold").setBackground("#172b42").setFontColor("#ffffff");
  orders.autoResizeColumns(1, 12);
  products.autoResizeColumns(1, 4);
  Logger.log("COWS Sheet: " + ss.getUrl());
  return ss.getUrl();
}

function doPost(e) {
  try {
    const raw = e && e.parameter && e.parameter.payload;
    if (!raw) throw new Error("Thiếu dữ liệu đơn hàng.");
    const order = JSON.parse(raw);
    const result = saveOrder_(order);
    return response_(true, "Đơn hàng " + result.orderId + " đã được ghi nhận.", result.orderId);
  } catch (err) {
    return response_(false, err && err.message ? err.message : "Không thể ghi nhận đơn hàng.", "");
  }
}

function saveOrder_(order) {
  if (!order || !order.customer || !Array.isArray(order.items) || !order.items.length) throw new Error("Thông tin đơn hàng không hợp lệ.");
  const c = order.customer;
  ["name", "phone", "email", "address"].forEach(k => {
    if (!String(c[k] || "").trim()) throw new Error("Vui lòng điền đầy đủ thông tin khách hàng.");
  });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c.email))) throw new Error("Email không hợp lệ.");

  const delivery = String(order.deliveryDate || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(delivery)) throw new Error("Ngày nhận hàng không hợp lệ.");
  const nowText = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd");
  const minDate = new Date(nowText + "T00:00:00");
  minDate.setDate(minDate.getDate() + 2);
  const minKey = Utilities.formatDate(minDate, CONFIG.TIMEZONE, "yyyy-MM-dd");
  if (delivery < minKey) throw new Error("Ngày nhận hàng cần cách ngày đặt ít nhất 2 ngày.");

  const ssId = PropertiesService.getScriptProperties().getProperty("COWS_SPREADSHEET_ID");
  if (!ssId) throw new Error("Quản trị viên chưa chạy bước thiết lập Google Sheets.");
  const ss = SpreadsheetApp.openById(ssId);
  const productsSheet = ss.getSheetByName(CONFIG.PRODUCTS_TAB);
  const rows = productsSheet.getDataRange().getValues();
  const catalog = {};
  rows.slice(1).forEach(r => { if (r[0]) catalog[String(r[0])] = { name: String(r[1]), price: Number(r[2]), active: r[3] === true }; });

  const snapshots = [];
  let total = 0;
  order.items.forEach(item => {
    const p = catalog[String(item.id)];
    const qty = Number(item.quantity);
    if (!p || !p.active || !Number.isInteger(qty) || qty < 1 || qty > 30) throw new Error("Sản phẩm hoặc số lượng không hợp lệ.");
    const line = p.price * qty;
    total += line;
    snapshots.push({ id: String(item.id), name: p.name, unitPrice: p.price, quantity: qty, lineTotal: line });
  });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = ss.getSheetByName(CONFIG.ORDERS_TAB);
    const orderId = "COWS-" + Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyyMMdd-HHmmss") + "-" + Math.floor(100 + Math.random() * 900);
    const placedAt = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "dd/MM/yyyy HH:mm:ss");
    const productText = snapshots.map(p => p.name + " × " + p.quantity + " | " + p.unitPrice + "đ | " + p.lineTotal + "đ").join("\n");
    sheet.appendRow([orderId, placedAt, c.name, c.phone, c.email, c.address, delivery, productText, total, c.payment || "", c.note || "", "Mới"]);
    MailApp.sendEmail({
      to: CONFIG.NOTIFY_EMAIL,
      subject: "[COWS] Có đơn hàng mới " + orderId,
      body: "Có đơn hàng mới trên website COWS.\n\nMã đơn: " + orderId + "\nKhách hàng: " + c.name + "\nĐiện thoại: " + c.phone + "\nEmail: " + c.email + "\nĐịa chỉ: " + c.address + "\nNgày nhận: " + delivery + "\n\n" + productText + "\nTổng cộng: " + total.toLocaleString("vi-VN") + "đ\nThanh toán: " + (c.payment || "") + "\nGhi chú: " + (c.note || "") + "\n\nGoogle Sheets: " + ss.getUrl()
    });
    return { orderId: orderId };
  } finally {
    lock.releaseLock();
  }
}

function response_(ok, message, orderId) {
  const payload = JSON.stringify({ type: "COWS_ORDER_RESULT", ok: ok, message: message, orderId: orderId });
  const safe = payload.replace(/</g, "\\u003c");
  return HtmlService.createHtmlOutput("<!doctype html><html><body><script>parent.postMessage(" + safe + ", '*');</script></body></html>");
}
