import React, { useEffect, useState } from "react";
import socket from "../socket";
import { useNavigate } from "react-router-dom";
import LogoutButton from "../components/LogoutButton";
import "./Waiter.css";
import api from "../api"; // adjust path if needed

export default function Waiter() {
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [manualTable, setManualTable] = useState("");
  const [searchTable, setSearchTable] = useState("");
  const [notifications, setNotifications] = useState([]);

  const [liveTables, setLiveTables] = useState([]);
  const [addItemModal, setAddItemModal] = useState({
    open: false,
    order: null,
    search: "",
    qty: 1,
    product: null,
    products: [],
  });

  const [modal, setModal] = useState({
    open: false,
    type: "info", // info | error
    message: "",
  });

  const [callModal, setCallModal] = useState({
    open: false,
    message: "",
  });

  const [disableModal, setDisableModal] = useState({
    open: false,
    message: "",
  });

  // ✅ TOGGLE STATES
  const [showReady, setShowReady] = useState(true);
  const [showUnpaid, setShowUnpaid] = useState(true);

  const [removeConfirm, setRemoveConfirm] = useState({
    open: false,
    type: null, // "item" | "addon"
    orderId: null,
    itemId: null,
    addonId: null,
  });

  // const token = localStorage.getItem("token");

  // const authHeader = {
  //   "Content-Type": "application/json",
  //   Authorization: `Bearer ${token}`,
  // };

  const token = localStorage.getItem("token");

  const authHeaders = {
    Authorization: `Bearer ${token}`,
  };

  /* ===================== */
  /* FETCH ORDERS */
  /* ===================== */
  // const fetchOrders = async () => {
  //   const res = await fetch("http://localhost:5000/orders", {
  //     headers: authHeader,
  //   });
  //   const data = await res.json();
  //   setOrders(data);
  // };

  const fetchOrders = async () => {
    const data = await api("/orders", {
      headers: authHeaders,
    });
    setOrders(data);
  };

  const fetchLiveTables = async () => {
    try {
      const data = await api("/tables/live", {
        headers: authHeaders,
      });
      setLiveTables(data);
    } catch (err) {
      console.error("Failed to fetch live tables");
    }
  };

  const releaseTable = async (tableNo) => {
    if (!window.confirm(`Release Table ${tableNo}?`)) return;

    try {
      await api(`/tables/${tableNo}`, {
        method: "DELETE",
        headers: authHeaders,
      });

      fetchLiveTables();
      fetchOrders(); // ✅ ADD THIS
    } catch {
      alert("Failed to release table");
    }
  };

  const searchProducts = async (q) => {
    if (!q) return setAddItemModal((p) => ({ ...p, products: [] }));

    const data = await api(`/products?search=${q}`, {
      headers: authHeaders,
    });

    setAddItemModal((p) => ({
      ...p,
      products: Array.isArray(data.products) ? data.products : [],
    }));
  };

  const openAddItemModal = (order) => {
    setAddItemModal({
      open: true,
      order,
      search: "",
      qty: 1,
      product: null,
      products: [],
    });
  };

  const askRemoveItem = (orderId, itemId) => {
    setRemoveConfirm({
      open: true,
      type: "item",
      orderId,
      itemId,
    });
  };

  const askRemoveAddonItem = (orderId, addonId, itemId) => {
    setRemoveConfirm({
      open: true,
      type: "addon",
      orderId,
      addonId,
      itemId,
    });
  };

  const confirmRemove = async () => {
    const { type, orderId, itemId, addonId } = removeConfirm;

    if (type === "item") {
      await api(`/orders/${orderId}/items/remove`, {
        method: "PUT",
        headers: authHeaders,
        body: { itemId },
      });
    }

    if (type === "addon") {
      await api(`/orders/${orderId}/addons/remove`, {
        method: "PUT",
        headers: authHeaders,
        body: { addonId, itemId },
      });
    }

    socket.emit("refreshOrders");
    setRemoveConfirm({ open: false });
  };

  const submitAddItem = async () => {
    const { order, product, qty } = addItemModal;
    if (!product || qty < 1) return;

    await api(`/orders/${order._id}/items/add`, {
      method: "PUT",
      headers: authHeaders,
      body: {
        items: [
          {
            productId: product._id,
            title: product.title,
            price: product.price,
            qty,
          },
        ],
      },
    });

    socket.emit("refreshOrders");
    setAddItemModal({ open: false });
  };

  /* ===================== */
  /* SOCKET: WAITER CALL */
  /* ===================== */
  const getCallMessage = (source) => {
    if (source === "menu") return "Customer needs assistance";
    if (source === "kitchen") return "Order ready – pickup from kitchen";
    return "Waiter call";
  };

  /* ===================== */
  /* SOCKET + INITIAL LOAD */
  /* ===================== */

  useEffect(() => {
    console.log("ORDERS FROM API:", orders);
  }, [orders]);

  useEffect(() => {
    fetchLiveTables();

    socket.on("tableReleased", fetchLiveTables);

    // socket.on("refreshOrders", fetchLiveTables);

    return () => {
      socket.off("tableReleased", fetchLiveTables);

      // socket.off("refreshOrders", fetchLiveTables);
    };
  }, []);

  useEffect(() => {
    const handleAdminCall = ({ message }) => {
      setCallModal({
        open: true,
        message: message || "📞 Admin is calling you",
      });
    };

    socket.on("adminCall", handleAdminCall);
    return () => socket.off("adminCall", handleAdminCall);
  }, []);

  // useEffect(() => {
  //   fetchOrders();

  //   socket.on("refreshOrders", fetchOrders);
  //   fetchLiveTables();

  //   return () => {
  //     socket.off("refreshOrders", fetchOrders);
  //   };
  // }, []);

  useEffect(() => {
    fetchOrders();
    fetchLiveTables();
  }, []);

  useEffect(() => {
    const handleRefresh = () => {
      fetchOrders();
      fetchLiveTables();
    };

    socket.on("refreshOrders", handleRefresh);

    return () => {
      socket.off("refreshOrders", handleRefresh);
    };
  }, []);

  useEffect(() => {
    const handleDisable = (id) => {
      if (id === localStorage.getItem("userId")) {
        setDisableModal({
          open: true,
          message: "🚫 Your account has been disabled by admin.",
        });
      }
    };

    socket.on("userDisabled", handleDisable);

    return () => {
      socket.off("userDisabled", handleDisable);
    };
  }, []);

  useEffect(() => {
    const userId = localStorage.getItem("userId");
    if (userId) {
      socket.emit("userOnline", userId);
    }

    return () => {
      if (userId) socket.emit("userOffline", userId);
    };
  }, []);

  // useEffect(() => {
  //   const handleSync = (calls) => {
  //     setNotifications(
  //       calls.map((c) => ({
  //         tableNo: c.tableNo,
  //         source: c.source,
  //         message: getCallMessage(c.source),
  //         handledBy: c.handledBy,
  //       }))
  //     );
  //   };

  //   socket.on("syncActiveCalls", handleSync);
  //   return () => socket.off("syncActiveCalls", handleSync);
  // }, []);

  useEffect(() => {
    const handleSync = (calls) => {
      setNotifications((prev) => {
        const existingKeys = new Set(
          prev.map((n) => `${n.tableNo}-${n.source}`)
        );

        const newOnes = calls.filter(
          (c) => !existingKeys.has(`${c.tableNo}-${c.source}`)
        );

        return [
          ...prev,
          ...newOnes.map((c) => ({
            tableNo: c.tableNo,
            source: c.source,
            message: getCallMessage(c.source),
            handledBy: c.handledBy,
          })),
        ];
      });
    };

    socket.on("syncActiveCalls", handleSync);
    return () => socket.off("syncActiveCalls", handleSync);
  }, []);

  useEffect(() => {
    socket.on("waiterCalled", ({ tableNo, source, handledBy }) => {
      setNotifications((prev) => {
        // prevent duplicates
        if (prev.some((n) => n.tableNo === tableNo && n.source === source)) {
          return prev;
        }

        return [
          ...prev,
          {
            tableNo,
            source,
            message: getCallMessage(source),
            handledBy,
          },
        ];
      });
    });

    socket.on("waiterCallHandled", ({ tableNo, source, handledBy }) => {
      setNotifications((prev) =>
        prev.map((n) =>
          n.tableNo === tableNo && n.source === source ? { ...n, handledBy } : n
        )
      );

      setTimeout(() => {
        setNotifications((prev) =>
          prev.filter((n) => !(n.tableNo === tableNo && n.source === source))
        );
      }, 5000);
    });

    return () => {
      socket.off("waiterCalled");
      socket.off("waiterCallHandled");
    };
  }, []);

  /* ===================== */
  /* SEARCH FILTER */
  /* ===================== */
  const filteredOrders = orders.filter((o) =>
    searchTable ? String(o.tableNo).includes(searchTable.trim()) : true
  );

  /* ===================== */
  /* ACTIONS */
  /* ===================== */
  // const markServed = async (order) => {
  //   await fetch(`http://localhost:5000/orders/${order._id}`, {
  //     method: "PUT",
  //     headers: authHeader,
  //     body: JSON.stringify({ status: "served" }),
  //   });

  //   socket.emit("refreshOrders");
  // };

  // const markPaid = async (order) => {
  //   await fetch(`http://localhost:5000/orders/${order._id}`, {
  //     method: "PUT",
  //     headers: authHeader,
  //     body: JSON.stringify({ paid: true }),
  //   });

  //   socket.emit("refreshOrders");
  // };

  const createOrderByWaiter = async () => {
    if (!manualTable) {
      setModal({
        open: true,
        type: "error",
        message: "Please enter a table number.",
      });
      return;
    }

    try {
      const session = await api("/tables/manual", {
        method: "POST",
        headers: authHeaders,
        body: { tableNo: Number(manualTable) },
      });

      // 🔥 set token so Menu works
      localStorage.setItem("tableToken", session.token);
      localStorage.setItem("tableNo", session.tableNo);

      // 🔥 GO TO MENU
      navigate(`/app/${session.tableNo}?token=${session.token}`);
    } catch (err) {
      if (err?.status === 409) {
        setModal({
          open: true,
          type: "error",
          message: "Table already active.",
        });
      } else {
        setModal({
          open: true,
          type: "error",
          message: "Failed to create table session.",
        });
      }
    }
  };

  const markServed = async (order) => {
    await api(`/orders/${order._id}`, {
      method: "PUT",
      headers: authHeaders,
      body: { status: "served" },
    });

    socket.emit("refreshOrders");
  };

  const updateItemQty = async (orderId, itemId, delta) => {
    await api(`/orders/${orderId}/items/qty`, {
      method: "PUT",
      headers: authHeaders,
      body: { itemId, delta },
    });

    socket.emit("refreshOrders");
  };

  const markPaid = async (order) => {
    await api(`/orders/${order._id}`, {
      method: "PUT",
      headers: authHeaders,
      body: { paid: true },
    });

    // 🔓 clear local session (important if POS is on same device)
    localStorage.removeItem("orderId");
    localStorage.removeItem("tableToken");

    socket.emit("refreshOrders");
  };

  const updateAddonQty = async (orderId, addonId, itemId, delta) => {
    await api(`/orders/${orderId}/addons/qty`, {
      method: "PUT",
      headers: authHeaders,
      body: { addonId, itemId, delta },
    });

    socket.emit("refreshOrders");
  };

  const createOrderForCustomer = () => {
    if (!manualTable) {
      setModal({
        open: true,
        type: "error",
        message: "Please enter a table number.",
      });
      return;
    }

    navigate(`/app/${manualTable}`);
    setManualTable("");
  };

  /* ===================== */
  /* ORDER GROUPS */
  /* ===================== */
  const activeOrders = filteredOrders.filter(
    (o) => o.status === "pending" || o.status === "making"
  );

  const readyOrders = filteredOrders.filter((o) => o.status === "ready");
  const servedUnpaidOrders = filteredOrders.filter(
    (o) => o.status === "served" && !o.paid
  );

  return (
    <div className="waiter-page">
      <div className="notifications">
        {notifications.map((n) => (
          <div
            key={`${n.tableNo}-${n.source}`}
            className={`notification ${n.source}`}
          >
            <strong>Table {n.tableNo}</strong>

            <p className="notification-message">{n.message}</p>

            {n.handledBy ? (
              <p className="handled">✅ {n.handledBy.name} is handling</p>
            ) : (
              <div className="actions">
                <button
                  onClick={() =>
                    socket.emit("handleWaiterCall", {
                      tableNo: n.tableNo,
                      source: n.source, // 🔥 REQUIRED
                      userId: localStorage.getItem("userId"),
                      name: localStorage.getItem("name"),
                    })
                  }
                >
                  Handle
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {callModal.open && (
        <div className="modal-backdrop">
          <div className="modal info">
            <p>{callModal.message}</p>
            <button
              className="modal-btn"
              onClick={() => setCallModal({ open: false, message: "" })}
            >
              OK
            </button>
          </div>
        </div>
      )}

      {removeConfirm.open && (
        <div className="modal-backdrop">
          <div className="modal danger">
            <h3>Confirm Removal</h3>
            <p>Are you sure you want to remove this item?</p>

            <div className="modal-actions">
              <button
                className="waiter-btn"
                onClick={() => setRemoveConfirm({ open: false })}
              >
                Cancel
              </button>

              <button className="waiter-btn danger" onClick={confirmRemove}>
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {disableModal.open && (
        <div className="modal-backdrop">
          <div className="modal danger">
            <p>{disableModal.message}</p>
            <button
              className="modal-btn"
              onClick={() => {
                localStorage.clear();
                window.location.href = "/login";
              }}
            >
              Logout
            </button>
          </div>
        </div>
      )}

      {modal.open && modal.type === "info" && (
        <div className="modal-backdrop">
          <div className="modal info">
            <p>{modal.message}</p>

            <button
              className="modal-btn"
              onClick={() => setModal({ open: false })}
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* ===== HEADER ===== */}
      <div className="waiter-header">
        <h2>Waiter Dashboard</h2>
        <LogoutButton />
      </div>

      {/* ===== CONTROLS ===== */}
      <div className="waiter-controls">
        <div className="waiter-search">
          <input
            className="waiter-input"
            placeholder="Search by Table No"
            value={searchTable}
            onChange={(e) => setSearchTable(e.target.value)}
          />
        </div>

        <div className="waiter-create">
          <h3>Create Order</h3>
          <div className="waiter-create-row">
            <input
              className="waiter-input"
              placeholder="Enter Table No"
              value={manualTable}
              onChange={(e) => setManualTable(e.target.value)}
            />
            <button className="waiter-btn" onClick={createOrderByWaiter}>
              Create Order
            </button>
          </div>
        </div>
      </div>

      {activeOrders.length > 0 && (
        <div className="waiter-section">
          <div className="waiter-section-header active">
            <span>Active Orders</span>
            <span className="waiter-badge">{activeOrders.length}</span>
          </div>

          <div className="waiter-section-content">
            {activeOrders.map((order) => (
              <OrderCard
                key={order._id}
                order={order}
                openAddItemModal={openAddItemModal}
                removeItem={askRemoveItem}
                removeAddonItem={askRemoveAddonItem}
                updateItemQty={updateItemQty}
                updateAddonQty={updateAddonQty}
              />
            ))}
          </div>
        </div>
      )}

      {liveTables.length > 0 && (
        <div className="waiter-section">
          <div className="waiter-section-header live">
            <span>Live Tables</span>
            <span className="waiter-badge">{liveTables.length}</span>
          </div>

          <div className="waiter-section-content">
            {liveTables.map((t) => (
              <div key={t._id} className="order-card live">
                <h4 className="order-title">Table {t.tableNo}</h4>

                <div className="order-actions">
                  <button
                    className="waiter-btn danger"
                    onClick={() => releaseTable(t.tableNo)}
                  >
                    Release Table
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================= READY ORDERS ================= */}
      <div className="waiter-section">
        <div
          className="waiter-section-header ready"
          onClick={() => setShowReady(!showReady)}
        >
          <span>Ready Orders</span>
          <span className="waiter-badge">{readyOrders.length}</span>
        </div>

        {showReady && (
          <div className="waiter-section-content">
            {readyOrders.map((order) => (
              <OrderCard
                key={order._id}
                order={order}
                openAddItemModal={openAddItemModal}
                removeItem={askRemoveItem}
                removeAddonItem={askRemoveAddonItem}
                updateItemQty={updateItemQty}
                updateAddonQty={updateAddonQty}
              >
                <button
                  className="waiter-btn secondary"
                  onClick={() => markServed(order)}
                >
                  Mark Served
                </button>
              </OrderCard>
            ))}
          </div>
        )}
      </div>

      {/* ================= UNPAID ================= */}
      <div className="waiter-section">
        <div
          className="waiter-section-header unpaid"
          onClick={() => setShowUnpaid(!showUnpaid)}
        >
          <span>Served (Unpaid)</span>
          <span className="waiter-badge">{servedUnpaidOrders.length}</span>
        </div>

        {showUnpaid && (
          <div className="waiter-section-content">
            {servedUnpaidOrders.map((order) => (
              <OrderCard
                key={order._id}
                order={order}
                openAddItemModal={openAddItemModal}
                removeItem={askRemoveItem}
                removeAddonItem={askRemoveAddonItem}
                updateItemQty={updateItemQty}
                updateAddonQty={updateAddonQty}
              >
                <button
                  className="waiter-btn pay"
                  onClick={() => markPaid(order)}
                >
                  Mark Paid
                </button>
              </OrderCard>
            ))}
          </div>
        )}
      </div>

      {addItemModal.open && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3>Add Item – Table {addItemModal.order.tableNo}</h3>

            <input
              placeholder="Search item"
              value={addItemModal.search}
              onChange={(e) => {
                const v = e.target.value;
                setAddItemModal((p) => ({ ...p, search: v }));
                searchProducts(v);
              }}
            />

            <ul className="suggestions">
              {addItemModal.products.map((p) => (
                <li
                  key={p._id}
                  onClick={() => setAddItemModal((m) => ({ ...m, product: p }))}
                >
                  {p.title} – ₹{p.price}
                </li>
              ))}
            </ul>

            {addItemModal.product && (
              <>
                <input
                  type="number"
                  min="1"
                  value={addItemModal.qty}
                  onChange={(e) =>
                    setAddItemModal((m) => ({
                      ...m,
                      qty: Number(e.target.value),
                    }))
                  }
                />

                <button onClick={submitAddItem}>Add</button>
              </>
            )}

            <button onClick={() => setAddItemModal({ open: false })}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function OrderCard({
  order,
  children,
  openAddItemModal,
  removeItem,
  removeAddonItem,
  updateItemQty,
  updateAddonQty,
}) {
  return (
    <div className="order-card">
      {/* <h4 className="order-title">Table {order.tableNo}</h4> */}

      <h4 className="order-title">
        {order.orderType === "takeaway"
          ? `🥡 Takeaway #${order.orderNo}`
          : `🪑 Table ${order.tableNo}`}
      </h4>

      <ul className="order-items">
        {order.items.map((item) => (
          <li key={item._id} className="order-item">
            <span>
              {item.title} × {item.qty}
            </span>

            {["pending", "making"].includes(order.status) && (
              <div className="qty-controls">
                <button onClick={() => updateItemQty(order._id, item._id, -1)}>
                  ➖
                </button>

                <span>{item.qty}</span>
                <button onClick={() => updateItemQty(order._id, item._id, +1)}>
                  ➕
                </button>

                <button onClick={() => removeItem(order._id, item._id)}>
                  ❌
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {order.addOns?.length > 0 && (
        <div className="addon-section">
          <p className="addon-title">Add-ons</p>

          {order.addOns.map((addon, addonIndex) =>
            addon.items.map((item, itemIndex) => (
              <div key={item._id} className="order-item addon">
                <span>
                  + {item.title} × {item.qty}
                </span>

                {["pending", "making"].includes(order.status) && (
                  <div className="qty-controls">
                    <button
                      onClick={() =>
                        updateAddonQty(order._id, addon._id, item._id, -1)
                      }
                    >
                      ➖
                    </button>

                    <span>{item.qty}</span>

                    <button
                      onClick={() =>
                        updateAddonQty(order._id, addon._id, item._id, +1)
                      }
                    >
                      ➕
                    </button>

                    <button
                      onClick={() =>
                        removeAddonItem(order._id, addon._id, item._id)
                      }
                    >
                      ❌
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      <p className="order-total">
        <strong>Total:</strong> ₹{order.total}
      </p>

      <div className="order-actions">{children}</div>

      {["pending", "making"].includes(order.status) && (
        <button className="waiter-btn" onClick={() => openAddItemModal(order)}>
          ➕ Add Item
        </button>
      )}
    </div>
  );
}
