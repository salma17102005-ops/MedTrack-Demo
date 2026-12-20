const STORAGE_KEY = "medtrack_medicines_v1";
const MOVEMENTS_KEY = "medtrack_movements_v1";

const SECTION_META = {
  dashboard: {
    title: "Dashboard",
    subtitle: "Overview of your pharmacy inventory and batch status"
  },
  inventory: {
    title: "Medicine Inventory",
    subtitle: "Search, review, and manage all medicine batches"
  },
  alerts: {
    title: "Expiry Alerts",
    subtitle: "Monitor expired batches and medicines expiring within 90 days"
  },
  insights: {
    title: "Insights",
    subtitle: "Summary statistics and distribution of your inventory"
  },
  "batch-tracking": {
    title: "Batch Tracking",
    subtitle: "Inspect batch details, log movements, and review timeline"
  },
  "qr-scanner": {
    title: "QR Scanner",
    subtitle: "Open internal batch records using Batch Number lookup"
  }
};

const DEFAULT_MEDICINES = [
  {
    id: "med-seed-1",
    name: "Panadol Extra",
    type: "Tablets",
    price: 45,
    batchNumber: "PAN-2026-001",
    quantity: 120,
    expiryDay: "30",
    expiryMonth: "06",
    expiryYear: "2028",
    supplierName: "Nile Pharma Supplies"
  }
];

const DEFAULT_MOVEMENTS = [
  {
    id: "mov-seed-1",
    batchNumber: "PAN-2026-001",
    medicineName: "Panadol Extra",
    type: "Received",
    quantityChange: 120,
    note: "Initial seed batch record",
    timestamp: "2026-01-10 09:00"
  }
];

let medicines = loadMedicines();
let movements = loadMovements();
let selectedBatchNumber = medicines[0]?.batchNumber || "";
let activeQrBatchNumber = medicines[0]?.batchNumber || "";

function loadMedicines() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_MEDICINES));
      return [...DEFAULT_MEDICINES];
    }
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [...DEFAULT_MEDICINES];
  } catch {
    return [...DEFAULT_MEDICINES];
  }
}

function loadMovements() {
  try {
    const saved = localStorage.getItem(MOVEMENTS_KEY);
    if (!saved) {
      localStorage.setItem(MOVEMENTS_KEY, JSON.stringify(DEFAULT_MOVEMENTS));
      return [...DEFAULT_MOVEMENTS];
    }
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [...DEFAULT_MOVEMENTS];
  } catch {
    return [...DEFAULT_MOVEMENTS];
  }
}

function saveMedicines() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(medicines));
}

function saveMovements() {
  localStorage.setItem(MOVEMENTS_KEY, JSON.stringify(movements));
}

function formatNow() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function recordMovement(batchNumber, medicineName, type, quantityChange, note) {
  movements.unshift({
    id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    batchNumber,
    medicineName,
    type,
    quantityChange,
    note,
    timestamp: formatNow()
  });
  saveMovements();
}

function getExpiryDateObject(item) {
  return new Date(Number(item.expiryYear), Number(item.expiryMonth) - 1, Number(item.expiryDay));
}

function formatExpiryDate(item) {
  const dd = String(item.expiryDay).padStart(2, "0");
  const mm = String(item.expiryMonth).padStart(2, "0");
  const yyyy = String(item.expiryYear);
  return `${dd}/${mm}/${yyyy}`;
}

function getExpiryStatus(item) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiryDate = getExpiryDateObject(item);
  expiryDate.setHours(0, 0, 0, 0);

  const diffDays = Math.ceil((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return { key: "expired", label: "Expired", days: diffDays };
  if (diffDays <= 90) return { key: "soon", label: `Expiring Soon (${diffDays}d)`, days: diffDays };
  return { key: "active", label: "Active", days: diffDays };
}

function isValidCalendarDate(day, month, year) {
  if (!/^\d{2}$/.test(day) || !/^\d{2}$/.test(month) || !/^\d{4}$/.test(year)) return false;
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return false;
  const dateObj = new Date(y, m - 1, d);
  return dateObj.getFullYear() === y && dateObj.getMonth() === m - 1 && dateObj.getDate() === d;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderStatusBadge(status) {
  return `<span class="status-badge ${status.key}">${escapeHtml(status.label)}</span>`;
}

function renderAll() {
  renderStats();
  renderDashboardTable();
  renderInventoryTable();
  renderAlerts();
  renderInsights();
  renderBatchTracking();
  renderQrScanner();
}

function renderStats() {
  const uniqueNames = new Set(medicines.map((m) => m.name.trim().toLowerCase()));
  const totalQty = medicines.reduce((sum, m) => sum + Number(m.quantity), 0);
  const alertCount = medicines.filter((m) => {
    const key = getExpiryStatus(m).key;
    return key === "expired" || key === "soon";
  }).length;

  document.getElementById("statTotalMedicines").textContent = uniqueNames.size;
  document.getElementById("statActiveBatches").textContent = medicines.length;
  document.getElementById("statExpiryAlerts").textContent = alertCount;
  document.getElementById("statTotalQuantity").textContent = totalQty.toLocaleString();

  const badge = document.getElementById("sidebarAlertBadge");
  if (alertCount > 0) {
    badge.textContent = alertCount;
    badge.classList.remove("d-none");
  } else {
    badge.classList.add("d-none");
  }
}

function renderDashboardTable() {
  const tbody = document.getElementById("dashboardTableBody");
  const recent = medicines.slice(0, 5);

  if (recent.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4">No medicines added yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = recent
    .map((item) => {
      const status = getExpiryStatus(item);
      return `
        <tr>
          <td>
            <div class="med-name">${escapeHtml(item.name)}</div>
            <div class="med-supplier">${escapeHtml(item.supplierName)}</div>
          </td>
          <td>${escapeHtml(item.type)}</td>
          <td><span class="batch-code">${escapeHtml(item.batchNumber)}</span></td>
          <td>${Number(item.quantity).toLocaleString()}</td>
          <td>${formatExpiryDate(item)}</td>
          <td>${renderStatusBadge(status)}</td>
        </tr>
      `;
    })
    .join("");
}

function renderInventoryTable() {
  const tbody = document.getElementById("inventoryTableBody");
  const emptyState = document.getElementById("inventoryEmptyState");
  const query = document.getElementById("searchInput").value.trim().toLowerCase();

  const filtered = medicines.filter((item) => {
    if (!query) return true;
    return (
      item.name.toLowerCase().includes(query) ||
      item.type.toLowerCase().includes(query) ||
      item.batchNumber.toLowerCase().includes(query)
    );
  });

  if (filtered.length === 0) {
    tbody.innerHTML = "";
    emptyState.classList.remove("d-none");
    return;
  }

  emptyState.classList.add("d-none");
  tbody.innerHTML = filtered
    .map((item) => {
      const status = getExpiryStatus(item);
      return `
        <tr>
          <td>
            <div class="med-name">${escapeHtml(item.name)}</div>
            <div class="med-supplier">${escapeHtml(item.supplierName)}</div>
          </td>
          <td>${escapeHtml(item.type)}</td>
          <td><span class="batch-code">${escapeHtml(item.batchNumber)}</span></td>
          <td>${Number(item.quantity).toLocaleString()}</td>
          <td>${formatExpiryDate(item)}</td>
          <td>${renderStatusBadge(status)}</td>
          <td class="text-end">
            <button type="button" class="btn-delete" data-delete-id="${escapeHtml(item.id)}">
              <i class="bi bi-trash3 me-1"></i>Delete
            </button>
          </td>
        </tr>
      `;
    })
    .join("");
}

function renderAlerts() {
  const expired = [];
  const soon = [];

  medicines.forEach((item) => {
    const status = getExpiryStatus(item);
    if (status.key === "expired") expired.push({ item, status });
    if (status.key === "soon") soon.push({ item, status });
  });

  document.getElementById("expiredCountPill").textContent = expired.length;
  document.getElementById("expiringSoonCountPill").textContent = soon.length;

  const expiredList = document.getElementById("expiredList");
  const soonList = document.getElementById("expiringSoonList");

  expiredList.innerHTML = expired.length
    ? expired
        .map(
          ({ item, status }) => `
            <div class="alert-item">
              <div>
                <div class="med-name">${escapeHtml(item.name)}</div>
                <div class="med-supplier">Batch: ${escapeHtml(item.batchNumber)} • Qty: ${Number(item.quantity)}</div>
              </div>
              <div class="text-end">
                ${renderStatusBadge(status)}
                <div class="med-supplier mt-1">${formatExpiryDate(item)}</div>
              </div>
            </div>
          `
        )
        .join("")
    : `<p class="text-muted mb-0">No expired medicines at the moment.</p>`;

  soonList.innerHTML = soon.length
    ? soon
        .map(
          ({ item, status }) => `
            <div class="alert-item">
              <div>
                <div class="med-name">${escapeHtml(item.name)}</div>
                <div class="med-supplier">Batch: ${escapeHtml(item.batchNumber)} • Qty: ${Number(item.quantity)}</div>
              </div>
              <div class="text-end">
                ${renderStatusBadge(status)}
                <div class="med-supplier mt-1">${formatExpiryDate(item)}</div>
              </div>
            </div>
          `
        )
        .join("")
    : `<p class="text-muted mb-0">No medicines expiring within the next 90 days.</p>`;
}

function renderInsights() {
  const typeContainer = document.getElementById("typeBreakdownContainer");
  const summaryContainer = document.getElementById("insightSummaryContainer");

  const typeCounts = {};
  let totalValue = 0;
  let activeCount = 0;
  let expiredCount = 0;
  let soonCount = 0;

  medicines.forEach((item) => {
    typeCounts[item.type] = (typeCounts[item.type] || 0) + Number(item.quantity);
    totalValue += Number(item.price) * Number(item.quantity);
    const key = getExpiryStatus(item).key;
    if (key === "active") activeCount++;
    if (key === "soon") soonCount++;
    if (key === "expired") expiredCount++;
  });

  const totalQty = Object.values(typeCounts).reduce((a, b) => a + b, 0);
  const sortedTypes = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]);

  typeContainer.innerHTML = sortedTypes.length
    ? sortedTypes
        .map(([type, qty]) => {
          const percent = totalQty ? Math.round((qty / totalQty) * 100) : 0;
          return `
            <div class="breakdown-row">
              <div class="breakdown-meta">
                <span>${escapeHtml(type)}</span>
                <span>${qty.toLocaleString()} units (${percent}%)</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width: ${percent}%"></div>
              </div>
            </div>
          `;
        })
        .join("")
    : `<p class="text-muted mb-0">Add medicines to see type distribution.</p>`;

  summaryContainer.innerHTML = `
    <div class="insight-tile">
      <span>Estimated Stock Value</span>
      <strong>${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP</strong>
    </div>
    <div class="insight-tile">
      <span>Healthy Active Batches</span>
      <strong>${activeCount}</strong>
    </div>
    <div class="insight-tile">
      <span>Expiring Within 90 Days</span>
      <strong>${soonCount}</strong>
    </div>
    <div class="insight-tile">
      <span>Expired Batches</span>
      <strong>${expiredCount}</strong>
    </div>
  `;
}

function renderBatchTracking() {
  const select = document.getElementById("batchSelect");
  const detailsBox = document.getElementById("batchDetailsCard");
  const timelineList = document.getElementById("batchTimelineList");
  const countLabel = document.getElementById("timelineCountLabel");

  if (medicines.length === 0) {
    select.innerHTML = `<option value="">No batches available</option>`;
    detailsBox.innerHTML = `<p class="text-muted mb-0 small">Add a medicine batch to view details.</p>`;
    countLabel.textContent = "0 events";
    timelineList.innerHTML = `<p class="text-muted mb-0">No movement history yet.</p>`;
    return;
  }

  if (!medicines.some((m) => m.batchNumber === selectedBatchNumber)) {
    selectedBatchNumber = medicines[0].batchNumber;
  }

  select.innerHTML = medicines
    .map(
      (m) =>
        `<option value="${escapeHtml(m.batchNumber)}" ${
          m.batchNumber === selectedBatchNumber ? "selected" : ""
        }>${escapeHtml(m.batchNumber)} — ${escapeHtml(m.name)}</option>`
    )
    .join("");

  const current = medicines.find((m) => m.batchNumber === selectedBatchNumber) || medicines[0];
  const status = getExpiryStatus(current);

  detailsBox.innerHTML = `
    <div><span class="batch-detail-label">Medicine</span><span class="batch-detail-value">${escapeHtml(current.name)}</span></div>
    <div><span class="batch-detail-label">Type</span><span class="batch-detail-value">${escapeHtml(current.type)}</span></div>
    <div><span class="batch-detail-label">Quantity</span><span class="batch-detail-value">${Number(current.quantity).toLocaleString()}</span></div>
    <div><span class="batch-detail-label">Expiry</span><span class="batch-detail-value">${formatExpiryDate(current)}</span></div>
    <div><span class="batch-detail-label">Supplier</span><span class="batch-detail-value">${escapeHtml(current.supplierName)}</span></div>
    <div><span class="batch-detail-label">Status</span>${renderStatusBadge(status)}</div>
  `;

  const batchMovements = movements.filter(
    (mov) => mov.batchNumber.toLowerCase() === current.batchNumber.toLowerCase()
  );

  countLabel.textContent = `${batchMovements.length} events`;

  timelineList.innerHTML = batchMovements.length
    ? batchMovements
        .map((mov) => {
          const cssClass = mov.type.toLowerCase().replace(/\s+/g, "-");
          const qtyText =
            mov.type === "Stock Check"
              ? "Audit"
              : `${mov.quantityChange >= 0 ? "+" : ""}${mov.quantityChange}`;
          return `
            <div class="timeline-item ${escapeHtml(cssClass)}">
              <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <strong>${escapeHtml(mov.type)} (${escapeHtml(qtyText)})</strong>
                <span class="med-supplier">${escapeHtml(mov.timestamp)}</span>
              </div>
              <div class="med-supplier mt-1">${escapeHtml(mov.note || "No note provided")}</div>
            </div>
          `;
        })
        .join("")
    : `<p class="text-muted mb-0">No movement events recorded for this batch yet.</p>`;
}

function renderQrScanner() {
  const chipsContainer = document.getElementById("qrQuickChips");
  const resultContainer = document.getElementById("qrRecordResult");

  chipsContainer.innerHTML = medicines
    .map(
      (m) =>
        `<button type="button" class="qr-chip" data-qr-batch="${escapeHtml(m.batchNumber)}">${escapeHtml(m.batchNumber)}</button>`
    )
    .join("");

  const query = activeQrBatchNumber.trim().toLowerCase();
  const match = medicines.find((m) => m.batchNumber.toLowerCase() === query);

  if (!match) {
    resultContainer.innerHTML = `
      <div class="empty-state py-4">
        <i class="bi bi-qr-code"></i>
        <h5>Batch record not found</h5>
        <p>Select a batch chip on the left or enter a valid Batch Number.</p>
      </div>
    `;
    return;
  }

  const status = getExpiryStatus(match);
  const internalToken = `MEDTRACK-BATCH:${match.batchNumber}|QTY:${match.quantity}|EXP:${formatExpiryDate(match)}`;

  resultContainer.innerHTML = `
    <div class="qr-record-card">
      <div class="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
        <div>
          <span class="batch-code">${escapeHtml(match.batchNumber)}</span>
          <h5 class="mt-2 mb-1 fw-bold">${escapeHtml(match.name)}</h5>
          <div class="med-supplier">${escapeHtml(match.type)} • Supplier: ${escapeHtml(match.supplierName)}</div>
        </div>
        ${renderStatusBadge(status)}
      </div>

      <div class="row g-2 mb-3">
        <div class="col-6"><span class="batch-detail-label">Quantity</span><span class="batch-detail-value">${Number(match.quantity).toLocaleString()}</span></div>
        <div class="col-6"><span class="batch-detail-label">Price</span><span class="batch-detail-value">${Number(match.price).toFixed(2)} EGP</span></div>
        <div class="col-6"><span class="batch-detail-label">Expiry Date</span><span class="batch-detail-value">${formatExpiryDate(match)}</span></div>
      </div>

      <div class="batch-detail-label mb-1">Internal Record Payload</div>
      <div class="qr-token-box mb-3">${escapeHtml(internalToken)}</div>

      <button type="button" class="btn btn-soft-link" id="openInBatchTrackingBtn" data-batch="${escapeHtml(match.batchNumber)}">
        <i class="bi bi-diagram-3 me-1"></i>Open in Batch Tracking
      </button>
    </div>
  `;
}

function switchSection(sectionKey) {
  document.querySelectorAll(".content-section").forEach((sec) => sec.classList.remove("active"));
  document.querySelectorAll(".nav-link-item").forEach((btn) => btn.classList.remove("active"));

  const targetSection = document.getElementById(`section-${sectionKey}`);
  const targetBtn = document.querySelector(`.nav-link-item[data-section="${sectionKey}"]`);
  if (targetSection) targetSection.classList.add("active");
  if (targetBtn) targetBtn.classList.add("active");

  if (SECTION_META[sectionKey]) {
    document.getElementById("pageTitle").textContent = SECTION_META[sectionKey].title;
    document.getElementById("pageSubtitle").textContent = SECTION_META[sectionKey].subtitle;
  }

  closeMobileSidebar();
}

function showFormError(message) {
  const alertBox = document.getElementById("formErrorAlert");
  alertBox.textContent = message;
  alertBox.classList.remove("d-none");
}

function clearFormError() {
  const alertBox = document.getElementById("formErrorAlert");
  alertBox.textContent = "";
  alertBox.classList.add("d-none");
}

function showMovementError(message) {
  const alertBox = document.getElementById("movementFeedback");
  alertBox.textContent = message;
  alertBox.classList.remove("d-none");
}

function clearMovementError() {
  const alertBox = document.getElementById("movementFeedback");
  alertBox.textContent = "";
  alertBox.classList.add("d-none");
}

function closeMobileSidebar() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebarOverlay").classList.remove("show");
}

function setupNumericDateInput(inputId, nextInputId) {
  const input = document.getElementById(inputId);
  input.addEventListener("input", () => {
    input.value = input.value.replace(/\D/g, "");
    if (nextInputId && input.value.length === input.maxLength) {
      document.getElementById(nextInputId).focus();
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  renderAll();

  document.querySelectorAll(".nav-link-item").forEach((btn) => {
    btn.addEventListener("click", () => switchSection(btn.dataset.section));
  });

  document.getElementById("viewAllInventoryBtn").addEventListener("click", () => {
    switchSection("inventory");
  });

  document.getElementById("searchInput").addEventListener("input", renderInventoryTable);

  document.getElementById("inventoryTableBody").addEventListener("click", (event) => {
    const deleteBtn = event.target.closest("[data-delete-id]");
    if (!deleteBtn) return;

    const id = deleteBtn.dataset.deleteId;
    const item = medicines.find((m) => m.id === id);
    if (!item) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${item.name}" (Batch: ${item.batchNumber})?`
    );
    if (!confirmed) return;

    recordMovement(item.batchNumber, item.name, "Deleted", -Number(item.quantity), "Batch removed from inventory");
    medicines = medicines.filter((m) => m.id !== id);
    saveMedicines();
    renderAll();
  });

  document.getElementById("batchSelect").addEventListener("change", (e) => {
    selectedBatchNumber = e.target.value;
    clearMovementError();
    renderBatchTracking();
  });

  document.getElementById("movementForm").addEventListener("submit", (e) => {
    e.preventDefault();
    clearMovementError();

    const current = medicines.find((m) => m.batchNumber === selectedBatchNumber);
    if (!current) {
      showMovementError("Select a valid batch first.");
      return;
    }

    const type = document.getElementById("movementType").value;
    const qtyRaw = document.getElementById("movementQty").value.trim();
    const note = document.getElementById("movementNote").value.trim();
    const qty = Number(qtyRaw);

    if (qtyRaw === "" || Number.isNaN(qty) || !Number.isInteger(qty) || qty < 0) {
      showMovementError("Enter a valid non-negative whole number for quantity.");
      return;
    }

    let delta = 0;
    if (type === "Received") {
      if (qty === 0) {
        showMovementError("Received quantity must be greater than 0.");
        return;
      }
      current.quantity = Number(current.quantity) + qty;
      delta = qty;
    } else if (type === "Dispensed") {
      if (qty === 0 || qty > Number(current.quantity)) {
        showMovementError("Dispensed quantity must be between 1 and available stock.");
        return;
      }
      current.quantity = Number(current.quantity) - qty;
      delta = -qty;
    }

    recordMovement(
      current.batchNumber,
      current.name,
      type,
      delta,
      note || `${type} update`
    );
    saveMedicines();
    document.getElementById("movementForm").reset();
    renderAll();
  });

  document.getElementById("qrLookupForm").addEventListener("submit", (e) => {
    e.preventDefault();
    activeQrBatchNumber = document.getElementById("qrBatchInput").value.trim();
    renderQrScanner();
  });

  document.getElementById("qrQuickChips").addEventListener("click", (e) => {
    const chip = e.target.closest("[data-qr-batch]");
    if (!chip) return;
    activeQrBatchNumber = chip.dataset.qrBatch;
    document.getElementById("qrBatchInput").value = activeQrBatchNumber;
    renderQrScanner();
  });

  document.getElementById("qrRecordResult").addEventListener("click", (e) => {
    const btn = e.target.closest("#openInBatchTrackingBtn");
    if (!btn) return;
    selectedBatchNumber = btn.dataset.batch;
    switchSection("batch-tracking");
    renderBatchTracking();
  });

  setupNumericDateInput("expiryDay", "expiryMonth");
  setupNumericDateInput("expiryMonth", "expiryYear");
  setupNumericDateInput("expiryYear", null);

  const modalEl = document.getElementById("addMedicineModal");
  const addModal = new bootstrap.Modal(modalEl);

  modalEl.addEventListener("hidden.bs.modal", () => {
    document.getElementById("addMedicineForm").reset();
    clearFormError();
  });

  document.getElementById("addMedicineForm").addEventListener("submit", (event) => {
    event.preventDefault();
    clearFormError();

    const name = document.getElementById("medicineName").value.trim();
    const type = document.getElementById("medicineType").value.trim();
    const priceRaw = document.getElementById("medicinePrice").value.trim();
    const quantityRaw = document.getElementById("medicineQuantity").value.trim();
    const batchNumber = document.getElementById("batchNumber").value.trim();
    const supplierName = document.getElementById("supplierName").value.trim();
    const expiryDay = document.getElementById("expiryDay").value.trim();
    const expiryMonth = document.getElementById("expiryMonth").value.trim();
    const expiryYear = document.getElementById("expiryYear").value.trim();

    if (!name || !type || !priceRaw || !quantityRaw || !batchNumber || !supplierName) {
      showFormError("Please fill in all required fields.");
      return;
    }

    const price = Number(priceRaw);
    if (Number.isNaN(price) || price < 0) {
      showFormError("Price must be a valid non-negative number.");
      return;
    }

    const quantity = Number(quantityRaw);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      showFormError("Quantity must be a positive whole number.");
      return;
    }

    const duplicate = medicines.some((m) => m.batchNumber.toLowerCase() === batchNumber.toLowerCase());
    if (duplicate) {
      showFormError(`Batch number "${batchNumber}" already exists.`);
      return;
    }

    if (!isValidCalendarDate(expiryDay, expiryMonth, expiryYear)) {
      showFormError("Please enter a valid expiry date in DD / MM / YYYY format (e.g., 30 / 06 / 2028).");
      return;
    }

    const newItem = {
      id: `med-${Date.now()}`,
      name,
      type,
      price,
      batchNumber,
      quantity,
      expiryDay,
      expiryMonth,
      expiryYear,
      supplierName
    };

    medicines.unshift(newItem);
    selectedBatchNumber = newItem.batchNumber;
    activeQrBatchNumber = newItem.batchNumber;
    recordMovement(newItem.batchNumber, newItem.name, "Created", quantity, "Added new medicine batch");
    saveMedicines();
    renderAll();
    addModal.hide();
  });

  document.getElementById("menuToggleBtn").addEventListener("click", () => {
    document.getElementById("sidebar").classList.add("open");
    document.getElementById("sidebarOverlay").classList.add("show");
  });

  document.getElementById("sidebarOverlay").addEventListener("click", closeMobileSidebar);
});