(function () {
  "use strict";

  const config = window.assetTrackConfig || { useMockApi: true, demoDataVersion: "local" };
  const storeKey = "assettrack_demo_state";
  const versionKey = "assettrack_demo_version";

  const roles = {
    admin: {
      label: "Admin",
      name: "Maya Santos",
      department: "IT Governance",
      description: "Reviews the whole estate, restores archived records, and checks audit history."
    },
    manager: {
      label: "Asset Manager",
      name: "Leo Cruz",
      department: "IT Operations",
      description: "Registers assets, assigns custody, records returns, repairs, losses, and archives closed records."
    },
    employee: {
      label: "Employee",
      name: "Nina Reyes",
      department: "Design",
      description: "Views assigned equipment and acknowledges custody or return notes."
    }
  };

  const statusLabels = {
    available: "Available",
    assigned: "Assigned",
    repair: "Under Repair",
    retired: "Retired",
    lost: "Lost",
    archived: "Archived"
  };

  const initialState = {
    assets: [
      {
        id: "asset-001",
        tag: "AT-LT-1001",
        category: "Laptop",
        brand: "Lenovo",
        model: "ThinkPad T14",
        serial: "PF4J9A21",
        status: "assigned",
        holder: "Nina Reyes",
        department: "Design",
        condition: "Good",
        createdAt: "2026-05-04",
        archived: false,
        notes: "Primary design workstation with encrypted drive."
      },
      {
        id: "asset-002",
        tag: "AT-MN-2044",
        category: "Monitor",
        brand: "Dell",
        model: "P2422H",
        serial: "DL24-90QP",
        status: "available",
        holder: "",
        department: "IT Storage",
        condition: "Good",
        createdAt: "2026-05-08",
        archived: false,
        notes: "Ready for assignment."
      },
      {
        id: "asset-003",
        tag: "AT-PH-0310",
        category: "Phone",
        brand: "Samsung",
        model: "Galaxy A55",
        serial: "SM55-7L2K",
        status: "repair",
        holder: "Owen Lim",
        department: "Sales",
        condition: "Damaged",
        createdAt: "2026-04-20",
        archived: false,
        notes: "Cracked screen logged after field visit."
      },
      {
        id: "asset-004",
        tag: "AT-ID-5018",
        category: "Access Card",
        brand: "HID",
        model: "ProxCard II",
        serial: "HID-5018",
        status: "lost",
        holder: "Carlo Tan",
        department: "Facilities",
        condition: "Lost",
        createdAt: "2026-03-16",
        archived: false,
        notes: "Replacement issued; pending archive after review."
      },
      {
        id: "asset-005",
        tag: "AT-TB-0877",
        category: "Tablet",
        brand: "Apple",
        model: "iPad Air",
        serial: "GQ7K-0877",
        status: "retired",
        holder: "",
        department: "IT Storage",
        condition: "Retired",
        createdAt: "2025-12-09",
        archived: true,
        notes: "Battery health below policy threshold."
      }
    ],
    logs: [
      logSeed("asset-001", "Assigned", "Leo Cruz", "Laptop assigned to Nina Reyes for Design onboarding.", "2026-06-01T09:15:00.000Z"),
      logSeed("asset-003", "Repair opened", "Leo Cruz", "Screen damage recorded and asset moved to repair.", "2026-06-08T03:20:00.000Z"),
      logSeed("asset-004", "Marked lost", "Maya Santos", "Access card marked lost after employee report.", "2026-06-10T01:45:00.000Z"),
      logSeed("asset-005", "Archived", "Maya Santos", "Retired tablet archived after disposal review.", "2026-06-12T06:10:00.000Z")
    ],
    activeRole: null,
    selectedAssetId: "asset-001",
    view: "dashboard",
    filters: { search: "", status: "all", archive: "active" }
  };

  const state = loadState();
  const app = document.getElementById("app");
  let toastTimer = null;

  const mockApi = {
    login(role) {
      state.activeRole = role;
      audit("Session started", `Demo login as ${roles[role].label}.`);
      saveState();
      render();
    },
    logout() {
      state.activeRole = null;
      state.view = "dashboard";
      saveState();
      render();
    },
    createAsset(form) {
      const tag = form.get("tag").trim().toUpperCase();
      const serial = form.get("serial").trim();
      if (!tag || !serial) return notify("Asset tag and serial number are required.");
      if (state.assets.some((asset) => asset.tag.toUpperCase() === tag)) {
        return notify("That asset tag already exists.");
      }

      const asset = {
        id: `asset-${Date.now()}`,
        tag,
        category: form.get("category").trim() || "Equipment",
        brand: form.get("brand").trim() || "Unspecified",
        model: form.get("model").trim() || "Unspecified",
        serial,
        status: "available",
        holder: "",
        department: "IT Storage",
        condition: "Good",
        createdAt: today(),
        archived: false,
        notes: form.get("notes").trim() || "Registered through the portfolio demo."
      };

      state.assets.unshift(asset);
      state.selectedAssetId = asset.id;
      state.view = "details";
      audit("Asset registered", `${asset.tag} registered with serial ${asset.serial}.`, asset.id);
      saveState();
      notify(`${asset.tag} registered.`);
      render();
    },
    assign(assetId, employee, department) {
      const asset = findAsset(assetId);
      if (!asset || asset.status !== "available") return notify("Only available assets can be assigned.");
      if (!employee.trim()) return notify("Employee name is required for assignment.");
      asset.status = "assigned";
      asset.holder = employee.trim();
      asset.department = department.trim() || "Unassigned department";
      asset.condition = "Good";
      audit("Assigned", `${asset.tag} assigned to ${asset.holder}.`, asset.id);
      saveState();
      notify(`${asset.tag} assigned.`);
      render();
    },
    returnAsset(assetId, condition, remarks) {
      const asset = findAsset(assetId);
      if (!asset || asset.status !== "assigned") return notify("Only assigned assets can be returned.");
      const previousHolder = asset.holder;
      asset.holder = "";
      asset.department = "IT Storage";
      asset.condition = condition;
      asset.status = condition === "Damaged" ? "repair" : "available";
      audit("Returned", `${asset.tag} returned by ${previousHolder}. Condition: ${condition}. ${remarks}`.trim(), asset.id);
      saveState();
      notify(`${asset.tag} returned.`);
      render();
    },
    markRepair(assetId, remarks) {
      const asset = findAsset(assetId);
      if (!asset || asset.archived) return notify("Archived assets cannot be changed.");
      asset.status = "repair";
      asset.condition = "Damaged";
      audit("Repair opened", `${asset.tag} moved to repair. ${remarks}`.trim(), asset.id);
      saveState();
      notify(`${asset.tag} moved to repair.`);
      render();
    },
    markAvailable(assetId, remarks) {
      const asset = findAsset(assetId);
      if (!asset || asset.status !== "repair") return notify("Only repair assets can be released.");
      asset.status = "available";
      asset.condition = "Good";
      asset.holder = "";
      asset.department = "IT Storage";
      audit("Repair closed", `${asset.tag} released back to inventory. ${remarks}`.trim(), asset.id);
      saveState();
      notify(`${asset.tag} is available again.`);
      render();
    },
    retire(assetId, status, remarks) {
      const asset = findAsset(assetId);
      if (!asset || asset.archived) return notify("Archived assets cannot be changed.");
      asset.status = status;
      asset.condition = status === "lost" ? "Lost" : "Retired";
      asset.holder = status === "lost" ? asset.holder : "";
      audit(status === "lost" ? "Marked lost" : "Retired", `${asset.tag}: ${remarks || "No remarks provided."}`, asset.id);
      saveState();
      notify(`${asset.tag} marked ${statusLabels[status].toLowerCase()}.`);
      render();
    },
    archive(assetId) {
      const asset = findAsset(assetId);
      if (!asset) return;
      if (!["retired", "lost"].includes(asset.status)) return notify("Only lost or retired assets can be archived.");
      asset.archived = true;
      audit("Archived", `${asset.tag} archived from active inventory.`, asset.id);
      saveState();
      notify(`${asset.tag} archived.`);
      render();
    },
    restore(assetId) {
      const asset = findAsset(assetId);
      if (!asset) return;
      asset.archived = false;
      audit("Restored", `${asset.tag} restored to active inventory review queue.`, asset.id);
      saveState();
      notify(`${asset.tag} restored.`);
      render();
    },
    acknowledge(assetId) {
      const asset = findAsset(assetId);
      if (!asset) return;
      audit("Acknowledged", `${roles.employee.name} acknowledged custody details for ${asset.tag}.`, asset.id);
      saveState();
      notify("Acknowledgement recorded in the audit log.");
      render();
    },
    reset() {
      localStorage.removeItem(storeKey);
      localStorage.removeItem(versionKey);
      Object.assign(state, loadState(true));
      notify("Demo data reset.");
      render();
    }
  };

  function logSeed(assetId, action, actor, message, at) {
    return { id: `log-${assetId}-${action.replace(/\s+/g, "-").toLowerCase()}`, assetId, action, actor, message, at };
  }

  function loadState(forceSeed) {
    const currentVersion = config.demoDataVersion || "1";
    if (!forceSeed && localStorage.getItem(versionKey) === currentVersion) {
      const saved = localStorage.getItem(storeKey);
      if (saved) return JSON.parse(saved);
    }
    localStorage.setItem(versionKey, currentVersion);
    localStorage.setItem(storeKey, JSON.stringify(initialState));
    return JSON.parse(JSON.stringify(initialState));
  }

  function saveState() {
    localStorage.setItem(storeKey, JSON.stringify(state));
  }

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function activeUser() {
    return roles[state.activeRole];
  }

  function findAsset(assetId) {
    return state.assets.find((asset) => asset.id === assetId);
  }

  function audit(action, message, assetId) {
    const user = activeUser();
    state.logs.unshift({
      id: `log-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      assetId: assetId || "",
      action,
      actor: user ? user.name : "Demo system",
      message,
      at: new Date().toISOString()
    });
  }

  function notify(message) {
    clearTimeout(toastTimer);
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    document.body.querySelectorAll(".toast").forEach((node) => node.remove());
    document.body.appendChild(toast);
    toastTimer = setTimeout(() => toast.remove(), 3000);
  }

  function render() {
    if (!state.activeRole) {
      app.innerHTML = loginView();
      bindLogin();
      return;
    }

    app.innerHTML = `
      <div class="shell">
        ${sidebarView()}
        <main class="main">
          ${mainView()}
        </main>
      </div>
    `;
    bindApp();
  }

  function loginView() {
    return `
      <main class="login-page">
        <section class="login-copy">
          <h1>AssetTrack by Mark Vigo</h1>
          <p>A frontend-only portfolio demo for asset custody, inventory status, action logging, and archive review. It runs in the browser today and keeps a clean mock API boundary for a future Supabase backend.</p>
        </section>
        <section class="login-card">
          <h2>Choose a demo role</h2>
          <p>Choose a role to enter the demo. No credentials or test passwords are required.</p>
          <div class="login-grid">
            ${Object.entries(roles).map(([key, role]) => `
              <button class="role-button" data-login="${key}" data-tooltip="${tooltip(roleLoginTooltip(key))}">
                <strong>Continue as ${role.label}</strong>
                <span>${role.description}</span>
              </button>
            `).join("")}
          </div>
        </section>
      </main>
    `;
  }

  function sidebarView() {
    const items = [
      ["dashboard", "Dashboard"],
      ["assets", "Assets"],
      ["details", "Selected Asset"],
      ["logs", "Audit Log"],
      ["archive", "Archive"]
    ];
    const user = activeUser();
    return `
      <aside class="sidebar">
        <div class="brand">
          <strong>AssetTrack</strong>
          <span>by Mark Vigo</span>
          <span>Custody and inventory demo</span>
        </div>
        <div class="demo-note">Live demo mode: seeded localStorage data, mock API methods, no backend calls.</div>
        <nav class="nav">
          ${items.map(([view, label]) => `<button class="${state.view === view ? "active" : ""}" data-view="${view}">${label}</button>`).join("")}
        </nav>
        <div class="user-card">
          <strong>${user.name}</strong>
          <span>${user.label} / ${user.department}</span>
          <button class="btn secondary" data-logout>Switch role</button>
        </div>
      </aside>
    `;
  }

  function mainView() {
    const titles = {
      dashboard: ["Dashboard", "Role-specific actions and current asset posture."],
      assets: ["Assets", "Search, filter, select, and register demo equipment."],
      details: ["Selected Asset", "Lifecycle controls, custody details, and per-asset history."],
      logs: ["Audit Log", "Every demo action records actor, time, and business event."],
      archive: ["Archive", "Closed lost or retired records live here until restored."]
    };
    const [title, subtitle] = titles[state.view] || titles.dashboard;
    return `
      <header class="topbar">
        <div>
          <h1>${title}</h1>
          <p class="muted">${subtitle}</p>
        </div>
        <div class="button-row">
          <button class="btn ghost" data-reset data-tooltip="Backend version: reseed demo data through an admin-only endpoint or migration seed script.">Reset demo</button>
        </div>
      </header>
      ${state.view === "dashboard" ? dashboardView() : ""}
      ${state.view === "assets" ? assetsView() : ""}
      ${state.view === "details" ? detailsView() : ""}
      ${state.view === "logs" ? logsView() : ""}
      ${state.view === "archive" ? archiveView() : ""}
    `;
  }

  function dashboardView() {
    const activeAssets = state.assets.filter((asset) => !asset.archived);
    const counts = {
      total: activeAssets.length,
      assigned: activeAssets.filter((asset) => asset.status === "assigned").length,
      available: activeAssets.filter((asset) => asset.status === "available").length,
      repair: activeAssets.filter((asset) => asset.status === "repair").length
    };
    return `
      <section class="metrics">
        ${metric("Active assets", counts.total)}
        ${metric("Assigned", counts.assigned)}
        ${metric("Available", counts.available)}
        ${metric("Under repair", counts.repair)}
      </section>
      <section class="split" style="margin-top: 18px;">
        <div class="panel">
          <h2>Action Queue</h2>
          ${actionQueueView()}
        </div>
        <div class="panel">
          <h2>Recent Activity</h2>
          ${timelineView(state.logs.slice(0, 6))}
        </div>
      </section>
    `;
  }

  function metric(label, value) {
    return `<div class="metric"><strong>${value}</strong><span>${label}</span></div>`;
  }

  function actionQueueView() {
    const items = actionItems();
    if (!items.length) return `<div class="empty">No pending actions for this role.</div>`;
    return `<div class="queue-list">${items.map((item) => `
      <div class="queue-item">
        <strong>${item.label}</strong>
        <span class="muted">${item.asset.tag} / ${item.asset.category} / ${statusLabels[item.asset.status]}</span>
        <div class="button-row">
          <button class="btn" data-select="${item.asset.id}" data-next="details" data-tooltip="${tooltip(queueTooltip(item.asset))}">${item.cta}</button>
        </div>
      </div>
    `).join("")}</div>`;
  }

  function actionItems() {
    const activeAssets = state.assets.filter((asset) => !asset.archived);
    if (state.activeRole === "employee") {
      return activeAssets
        .filter((asset) => asset.holder === roles.employee.name)
        .map((asset) => ({ label: "Acknowledge custody", cta: "Open", asset }));
    }
    if (state.activeRole === "manager") {
      return activeAssets
        .filter((asset) => ["available", "assigned", "repair", "lost", "retired"].includes(asset.status))
        .slice(0, 5)
        .map((asset) => ({ label: managerQueueLabel(asset), cta: "Work item", asset }));
    }
    return state.assets
      .filter((asset) => asset.archived || asset.status === "lost" || asset.status === "retired")
      .map((asset) => ({ label: asset.archived ? "Review archive" : "Review closure", cta: "Inspect", asset }));
  }

  function managerQueueLabel(asset) {
    if (asset.status === "available") return "Assign available asset";
    if (asset.status === "assigned") return "Record return or issue";
    if (asset.status === "repair") return "Close repair";
    return "Archive closed record";
  }

  function assetsView() {
    const assets = filteredAssets();
    return `
      <section class="panel">
        <div class="toolbar">
          <input class="input" data-filter="search" value="${escapeAttr(state.filters.search)}" placeholder="Search tag, holder, serial, model">
          <select class="select" data-filter="status">
            ${option("all", "All statuses", state.filters.status)}
            ${Object.entries(statusLabels).filter(([key]) => key !== "archived").map(([key, label]) => option(key, label, state.filters.status)).join("")}
          </select>
          <select class="select" data-filter="archive">
            ${option("active", "Active records", state.filters.archive)}
            ${option("archived", "Archived records", state.filters.archive)}
            ${option("all", "All records", state.filters.archive)}
          </select>
          <button class="btn secondary" data-clear-filters data-tooltip="Backend version: these filters become query parameters so the API can page and filter server-side.">Clear</button>
        </div>
        ${assetListView(assets)}
      </section>
      ${state.activeRole !== "employee" ? createAssetView() : ""}
    `;
  }

  function createAssetView() {
    return `
      <section class="panel" style="margin-top: 18px;">
        <h2>Register Asset</h2>
        <form data-create-asset class="form-grid">
          ${field("Asset Tag", "tag", "AT-LT-2001")}
          ${field("Serial Number", "serial", "SN-2026-001")}
          ${field("Category", "category", "Laptop")}
          ${field("Brand", "brand", "Lenovo")}
          ${field("Model", "model", "ThinkPad T16")}
          <label class="field full">Notes<textarea class="textarea" name="notes" placeholder="Procurement source, warranty note, or custody policy note"></textarea></label>
          <div class="field full"><button class="btn" type="submit" data-tooltip="Backend version: validate required fields, enforce a unique asset tag, insert the asset, then write an audit log row in one transaction.">Register asset</button></div>
        </form>
      </section>
    `;
  }

  function field(label, name, placeholder) {
    return `<label class="field">${label}<input class="input" name="${name}" placeholder="${placeholder}"></label>`;
  }

  function filteredAssets() {
    const query = state.filters.search.trim().toLowerCase();
    return state.assets.filter((asset) => {
      const archiveMatch = state.filters.archive === "all" ||
        (state.filters.archive === "archived" ? asset.archived : !asset.archived);
      const statusMatch = state.filters.status === "all" || asset.status === state.filters.status;
      const searchText = `${asset.tag} ${asset.serial} ${asset.brand} ${asset.model} ${asset.holder} ${asset.category}`.toLowerCase();
      return archiveMatch && statusMatch && (!query || searchText.includes(query));
    });
  }

  function assetListView(assets) {
    if (!assets.length) return `<div class="empty">No assets match the current filters.</div>`;
    return `<div class="asset-list">${assets.map(assetRow).join("")}</div>`;
  }

  function assetRow(asset) {
    return `
      <article class="asset-row">
        <div>
          <div class="row-title">
            <strong>${asset.tag}</strong>
            ${statusBadge(asset)}
          </div>
          <div class="row-meta">${asset.category} / ${asset.brand} ${asset.model} / Serial ${asset.serial}</div>
          <div class="row-meta">Holder: ${asset.holder || "Unassigned"} / ${asset.department}</div>
        </div>
        <div class="button-row">
          <button class="btn secondary" data-select="${asset.id}" data-next="details" data-tooltip="Backend version: load asset details with custody history and condition logs by asset id.">Open</button>
        </div>
      </article>
    `;
  }

  function statusBadge(asset) {
    const cls = asset.archived ? "archived" : asset.status;
    return `<span class="status ${cls}">${asset.archived ? "Archived" : statusLabels[asset.status]}</span>`;
  }

  function detailsView() {
    const asset = findAsset(state.selectedAssetId) || state.assets[0];
    if (!asset) return `<div class="empty">No asset selected.</div>`;
    state.selectedAssetId = asset.id;
    const logs = state.logs.filter((log) => log.assetId === asset.id);
    return `
      <section class="detail-grid">
        <div class="panel">
          <div class="row-title">
            <h2 style="margin: 0;">${asset.tag}</h2>
            ${statusBadge(asset)}
          </div>
          <p class="muted">${asset.category} / ${asset.brand} ${asset.model} / Serial ${asset.serial}</p>
          <div class="metrics">
            ${metric("Condition", asset.condition)}
            ${metric("Holder", asset.holder || "None")}
            ${metric("Department", asset.department)}
            ${metric("Created", asset.createdAt)}
          </div>
          <section style="margin-top: 18px;">
            <h2>Lifecycle Actions</h2>
            ${actionsForAsset(asset)}
          </section>
        </div>
        <div class="panel">
          <h2>Asset History</h2>
          ${timelineView(logs)}
        </div>
      </section>
    `;
  }

  function actionsForAsset(asset) {
    if (state.activeRole === "employee") {
      if (asset.holder !== roles.employee.name) return `<div class="empty">Employees can only act on their assigned assets.</div>`;
      return `<button class="btn" data-action="acknowledge" data-id="${asset.id}" data-tooltip="Backend version: save an employee acknowledgement row tied to the assignment and authenticated user.">Acknowledge custody</button>`;
    }

    if (asset.archived) {
      return state.activeRole === "admin"
        ? `<button class="btn" data-action="restore" data-id="${asset.id}" data-tooltip="Backend version: flip the archive flag, keep the original lifecycle status, and append an admin audit event.">Restore from archive</button>`
        : `<div class="empty">Archived records are read-only for Asset Managers.</div>`;
    }

    const forms = [];
    if (asset.status === "available") {
      forms.push(`
        <form data-action-form="assign" data-id="${asset.id}" class="form-grid">
          ${fieldWithValue("Employee", "employee", "Nina Reyes")}
          ${fieldWithValue("Department", "department", "Design")}
          <div class="field full"><button class="btn" type="submit" data-tooltip="Backend version: verify the asset is still available, create an assignment, update current holder, and log the custody event atomically.">Assign asset</button></div>
        </form>
      `);
    }
    if (asset.status === "assigned") {
      forms.push(`
        <form data-action-form="return" data-id="${asset.id}" class="form-grid">
          <label class="field">Return Condition
            <select class="select" name="condition">
              <option>Good</option>
              <option>Damaged</option>
            </select>
          </label>
          ${fieldWithValue("Remarks", "remarks", "Returned during equipment refresh")}
          <div class="field full"><button class="btn" type="submit" data-tooltip="Backend version: close the open assignment, clear current holder, set condition, and route damaged returns to repair.">Record return</button></div>
        </form>
        <form data-action-form="repair" data-id="${asset.id}" class="form-grid">
          ${fieldWithValue("Repair Note", "remarks", "Issue found during custody check")}
          <div class="field full"><button class="btn warn" type="submit" data-tooltip="Backend version: create a condition log, move status to Under Repair, and preserve the custody trail.">Open repair</button></div>
        </form>
      `);
    }
    if (asset.status === "repair") {
      forms.push(`
        <form data-action-form="available" data-id="${asset.id}" class="form-grid">
          ${fieldWithValue("Closure Note", "remarks", "Repair completed and tested")}
          <div class="field full"><button class="btn" type="submit" data-tooltip="Backend version: close the repair condition log and make the asset available for the next assignment.">Release to inventory</button></div>
        </form>
      `);
    }
    if (!["retired", "lost"].includes(asset.status)) {
      forms.push(`
        <form data-action-form="retire" data-id="${asset.id}" class="form-grid">
          <label class="field">Closure Type
            <select class="select" name="status">
              <option value="retired">Retired</option>
              <option value="lost">Lost</option>
            </select>
          </label>
          ${fieldWithValue("Reason", "remarks", "Reached end of service life")}
          <div class="field full"><button class="btn danger" type="submit" data-tooltip="Backend version: mark the lifecycle as retired or lost while keeping the record active until review/archive.">Close asset</button></div>
        </form>
      `);
    } else {
      forms.push(`<button class="btn danger" data-action="archive" data-id="${asset.id}" data-tooltip="Backend version: soft-archive the closed record so reports can hide it without deleting audit history.">Archive closed record</button>`);
    }
    return `<div class="asset-list">${forms.join("")}</div>`;
  }

  function fieldWithValue(label, name, value) {
    return `<label class="field">${label}<input class="input" name="${name}" value="${escapeAttr(value)}"></label>`;
  }

  function logsView() {
    return `<section class="panel">${timelineView(state.logs)}</section>`;
  }

  function archiveView() {
    const archived = state.assets.filter((asset) => asset.archived);
    return `<section class="panel">${assetListView(archived)}</section>`;
  }

  function timelineView(logs) {
    if (!logs.length) return `<div class="empty">No audit events yet.</div>`;
    return `<div class="timeline">${logs.map((log) => `
      <article class="timeline-item">
        <strong>${log.action}</strong>
        <p>${log.message}</p>
        <small>${log.actor} / ${formatDate(log.at)}</small>
      </article>
    `).join("")}</div>`;
  }

  function formatDate(value) {
    return new Intl.DateTimeFormat("en", {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(new Date(value));
  }

  function option(value, label, selected) {
    return `<option value="${value}" ${value === selected ? "selected" : ""}>${label}</option>`;
  }

  function roleLoginTooltip(role) {
    const descriptions = {
      admin: "Backend version: authenticate through cookie or Supabase auth, then load admin permissions from the user role.",
      manager: "Backend version: authenticate the asset manager and scope write actions to authorized inventory workflows.",
      employee: "Backend version: authenticate the employee and only return assets assigned to their user id."
    };
    return descriptions[role];
  }

  function queueTooltip(asset) {
    if (state.activeRole === "employee") return "Backend version: derive this queue from open assignments that need employee acknowledgement.";
    if (asset.status === "available") return "Backend version: query available assets and create assignment records when the manager acts.";
    if (asset.status === "assigned") return "Backend version: query open custody records so returns and issues update the correct assignment.";
    if (asset.status === "repair") return "Backend version: query active condition logs and close repairs with a timestamped event.";
    return "Backend version: query closed records awaiting archive review and preserve every lifecycle event.";
  }

  function tooltip(value) {
    return escapeAttr(value);
  }

  function escapeAttr(value) {
    return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }

  function bindLogin() {
    app.querySelectorAll("[data-login]").forEach((button) => {
      button.addEventListener("click", () => mockApi.login(button.dataset.login));
    });
  }

  function bindApp() {
    app.querySelectorAll("[data-view]").forEach((button) => {
      button.addEventListener("click", () => {
        state.view = button.dataset.view;
        saveState();
        render();
      });
    });
    app.querySelector("[data-logout]")?.addEventListener("click", () => mockApi.logout());
    app.querySelector("[data-reset]")?.addEventListener("click", () => mockApi.reset());
    app.querySelectorAll("[data-select]").forEach((button) => {
      button.addEventListener("click", () => {
        state.selectedAssetId = button.dataset.select;
        state.view = button.dataset.next || "details";
        saveState();
        render();
      });
    });
    app.querySelectorAll("[data-filter]").forEach((input) => {
      input.addEventListener("input", () => {
        state.filters[input.dataset.filter] = input.value;
        saveState();
        render();
      });
    });
    app.querySelector("[data-clear-filters]")?.addEventListener("click", () => {
      state.filters = { search: "", status: "all", archive: "active" };
      saveState();
      render();
    });
    app.querySelector("[data-create-asset]")?.addEventListener("submit", (event) => {
      event.preventDefault();
      mockApi.createAsset(new FormData(event.currentTarget));
    });
    app.querySelectorAll("[data-action]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.dataset.id;
        const action = button.dataset.action;
        if (action === "archive") mockApi.archive(id);
        if (action === "restore") mockApi.restore(id);
        if (action === "acknowledge") mockApi.acknowledge(id);
      });
    });
    app.querySelectorAll("[data-action-form]").forEach((form) => {
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const data = new FormData(form);
        const id = form.dataset.id;
        const action = form.dataset.actionForm;
        if (action === "assign") mockApi.assign(id, data.get("employee"), data.get("department"));
        if (action === "return") mockApi.returnAsset(id, data.get("condition"), data.get("remarks"));
        if (action === "repair") mockApi.markRepair(id, data.get("remarks"));
        if (action === "available") mockApi.markAvailable(id, data.get("remarks"));
        if (action === "retire") mockApi.retire(id, data.get("status"), data.get("remarks"));
      });
    });
  }

  render();
})();
