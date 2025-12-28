console.log("script loaded");

/* ================= ELEMENT ================= */
const form = document.getElementById("expenseForm");
const list = document.getElementById("expenseList");
const totalEl = document.getElementById("total");
const downloadBtn = document.getElementById("downloadInvoice");
const cancelEditBtn = document.getElementById("cancelEdit");

const dateInput = document.getElementById("date");
const titleInput = document.getElementById("title");
const amountInput = document.getElementById("amount");

const clientNameInput = document.getElementById("clientName");
const clientAddressInput = document.getElementById("clientAddress");

const undoBox = document.getElementById("undoBox");
const undoBtn = document.getElementById("undoBtn");

/* ================= DATA ================= */
let expenses = (JSON.parse(localStorage.getItem("expenses")) || [])
  .filter(e => e && typeof e.amount === "number");

let editIndex = null;
let lastDeleted = null;
let undoTimer = null;

/* ================= CLIENT STORAGE ================= */
function saveClient() {
  localStorage.setItem(
    "clientInfo",
    JSON.stringify({
      name: clientNameInput.value,
      address: clientAddressInput.value
    })
  );
}

clientNameInput.addEventListener("input", saveClient);
clientAddressInput.addEventListener("input", saveClient);

const savedClient = JSON.parse(localStorage.getItem("clientInfo"));
if (savedClient) {
  clientNameInput.value = savedClient.name || "";
  clientAddressInput.value = savedClient.address || "";
}

/* ================= SAVE / UPDATE ================= */
form.addEventListener("submit", e => {
  e.preventDefault();

  const data = {
    date: dateInput.value,
    title: titleInput.value,
    amount: Number(amountInput.value)
  };

  if (!data.date || !data.title || data.amount <= 0) {
    alert("Input tidak valid");
    return;
  }

  if (editIndex !== null) {
    expenses[editIndex] = data;
    editIndex = null;
    cancelEditBtn.classList.add("hidden");
  } else {
    expenses.push(data);
  }

  form.reset();
  saveAndRender();
});

/* ================= RENDER ================= */
function render() {
  list.innerHTML = "";
  let total = 0;

  expenses.forEach((e, i) => {
    total += e.amount;

    const li = document.createElement("li");
    li.innerHTML = `
      <span>${e.date} - ${e.title}</span>
      <strong>Rp ${e.amount.toLocaleString("id-ID")}</strong>
      <div>
        <button data-edit="${i}">✏️</button>
        <button data-delete="${i}">🗑️</button>
      </div>
    `;
    list.appendChild(li);
  });

  totalEl.textContent = `Rp ${total.toLocaleString("id-ID")}`;
}

/* ================= EDIT & DELETE ================= */
list.addEventListener("click", e => {
  if (e.target.dataset.edit !== undefined) {
    const i = Number(e.target.dataset.edit);
    const d = expenses[i];
    if (!d) return;

    dateInput.value = d.date;
    titleInput.value = d.title;
    amountInput.value = d.amount;

    editIndex = i;
    cancelEditBtn.classList.remove("hidden");
  }

  if (e.target.dataset.delete !== undefined) {
    const i = Number(e.target.dataset.delete);
    lastDeleted = expenses.splice(i, 1)[0];
    saveAndRender();
    showUndo();
  }
});

/* ================= BATAL EDIT ================= */
cancelEditBtn.onclick = () => {
  editIndex = null;
  form.reset();
  cancelEditBtn.classList.add("hidden");
};

/* ================= UNDO DELETE ================= */
function showUndo() {
  undoBox.classList.add("show");
  clearTimeout(undoTimer);

  undoTimer = setTimeout(() => {
    undoBox.classList.remove("show");
    lastDeleted = null;
  }, 5000);
}

undoBtn.onclick = () => {
  if (lastDeleted) {
    expenses.push(lastDeleted);
    lastDeleted = null;
    saveAndRender();
  }
  undoBox.classList.remove("show");
};

/* ================= INVOICE (FINAL RAPI) ================= */
downloadBtn.onclick = () => {
  if (expenses.length === 0) {
    alert("Tidak ada data");
    return;
  }

  const jsPDF = window.jspdf.jsPDF;
  const pdf = new jsPDF("p", "mm", "a4");

  const pageWidth = pdf.internal.pageSize.getWidth();
  const startX = 14;
  const tableWidth = pageWidth - 28;
  const rowH = 10;

  const colW = {
    qty: 18,
    desc: tableWidth - 18 - 40 - 40,
    price: 40,
    amount: 40
  };

  const colX = {
    qty: startX,
    desc: startX + colW.qty,
    price: startX + colW.qty + colW.desc,
    amount: startX + colW.qty + colW.desc + colW.price
  };

  let y = 20;
  let total = 0;

  /* HEADER */
  pdf.setFont(undefined, "bold");
  pdf.setFontSize(14);
  pdf.text("cdr.co", startX, y);
  pdf.setFontSize(20);
  pdf.text("INVOICE", pageWidth - startX, y, { align: "right" });

  /* CLIENT */
  y = 45;
  pdf.setFontSize(11);
  pdf.text("Bill To", startX, y);
  y += 6;
  pdf.setFontSize(10);
  pdf.text(clientNameInput.value || "-", startX, y);
  y += 5;
  pdf.text(clientAddressInput.value || "-", startX, y);

  /* TABLE */
  y = 85;
  pdf.setLineWidth(0.6);
  pdf.setFont(undefined, "bold");

  // Header row
  pdf.rect(startX, y, tableWidth, rowH);
  pdf.rect(colX.qty, y, colW.qty, rowH);
  pdf.rect(colX.desc, y, colW.desc, rowH);
  pdf.rect(colX.price, y, colW.price, rowH);
  pdf.rect(colX.amount, y, colW.amount, rowH);

  pdf.setFontSize(10);
  pdf.text("QTY", colX.qty + colW.qty / 2, y + 6, { align: "center" });
  pdf.text("DESCRIPTION", colX.desc + 3, y + 6);
  pdf.text("UNIT PRICE", colX.price + colW.price / 2, y + 6, { align: "center" });
  pdf.text("AMOUNT", colX.amount + colW.amount / 2, y + 6, { align: "center" });

  y += rowH;

  // Data rows
  expenses.forEach(e => {
    total += e.amount;

    pdf.rect(colX.qty, y, colW.qty, rowH);
    pdf.rect(colX.desc, y, colW.desc, rowH);
    pdf.rect(colX.price, y, colW.price, rowH);
    pdf.rect(colX.amount, y, colW.amount, rowH);

    pdf.text("1", colX.qty + colW.qty / 2, y + 6, { align: "center" });
    pdf.text(e.title, colX.desc + 3, y + 6);
    pdf.text(
      "Rp " + e.amount.toLocaleString("id-ID"),
      colX.price + colW.price - 3,
      y + 6,
      { align: "right" }
    );
    pdf.text(
      "Rp " + e.amount.toLocaleString("id-ID"),
      colX.amount + colW.amount - 3,
      y + 6,
      { align: "right" }
    );

    y += rowH;
  });

  // Total
  pdf.rect(colX.qty, y, colW.qty + colW.desc + colW.price, rowH);
  pdf.rect(colX.amount, y, colW.amount, rowH);
  pdf.setFontSize(11);
  pdf.text("TOTAL", colX.qty + 5, y + 6);
  pdf.text(
    "Rp " + total.toLocaleString("id-ID"),
    colX.amount + colW.amount - 3,
    y + 6,
    { align: "right" }
  );

  // Footer
  y += 20;
  pdf.setFontSize(9);
  pdf.text("Invoice ini dibuat secara otomatis oleh sistem.", startX, y);

  pdf.save("Invoice.pdf");
};

/* ================= SAVE ================= */
function saveAndRender() {
  localStorage.setItem("expenses", JSON.stringify(expenses));
  render();
}

saveAndRender();
console.log("EVENT READY");