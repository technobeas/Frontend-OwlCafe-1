import React, { useEffect, useState } from "react";
import socket from "../../../socket";
import "./LiveOrders.css";
import api from "../../../api";

export default function LiveOrders() {
  const [orders, setOrders] = useState([]);
  const [openId, setOpenId] = useState(null);

  const [releaseModal, setReleaseModal] = useState({
    open: false,
    tableNo: null,
  });

  const load = async () => {
    try {
      const data = await api("/orders"); // JWT auto-added
      setOrders(data);
    } catch (err) {
      console.error("Failed to load orders", err);
    }
  };

  // const load = async () => {
  //   const res = await fetch("http://localhost:5000/orders");
  //   setOrders(await res.json());
  // };

  useEffect(() => {
    load();
    socket.on("refreshOrders", load);
    return () => socket.off("refreshOrders");
  }, []);

  return (
    <div className="order-history">
      <h2>🔥 Live Orders</h2>

      {orders.length === 0 && <p className="empty">No live orders right now</p>}

      {orders.map((order) => {
        const open = openId === order._id;

        return (
          <div key={order._id} className="order-card">
            {/* HEADER */}
            <div
              className="order-header"
              onClick={() => setOpenId(open ? null : order._id)}
            >
              {/* <h4>🪑 Table {order.tableNo}</h4> */}

              <h4>
                {order.orderType === "takeaway"
                  ? `🥡 Takeaway #${order.orderNo}`
                  : `🪑 Table ${order.tableNo}`}
              </h4>

              <div className="header-right">
                <span className={`status ${order.status.toLowerCase()}`}>
                  {order.status}
                </span>

                {order.assignedChef && (
                  <span className="chef-chip">
                    👨‍🍳 {order.assignedChef.name}
                  </span>
                )}

                <span className="order-total">₹{order.total}</span>
              </div>
            </div>

            {/* META */}
            <p className="order-meta">
              Order #{order._id.slice(-6)} •{" "}
              {new Date(order.createdAt).toLocaleTimeString()}
            </p>

            {/* DETAILS */}
            {open && (
              <div className="order-details">
                {/* ITEMS */}
                <ul>
                  {order.items.map((item) => (
                    <li key={item._id}>
                      <span>
                        {item.title} × {item.qty}
                      </span>
                      <span>₹{item.qty * item.price}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 🔓 RELEASE TABLE BUTTON */}
            {/* <button
              className="release-btn"
              onClick={() =>
                setReleaseModal({ open: true, tableNo: order.tableNo })
              }
            >
              🔓 Release Table
            </button> */}

            {order.orderType !== "takeaway" && (
              <button
                className="release-btn"
                onClick={() =>
                  setReleaseModal({ open: true, tableNo: order.tableNo })
                }
              >
                🔓 Release Table
              </button>
            )}
          </div>
        );
      })}
      {releaseModal.open && (
        <div className="modal-backdrop">
          <div className="modal danger">
            <h3>Release Table</h3>
            <p>
              Are you sure you want to release Table{" "}
              <strong>{releaseModal.tableNo}</strong>?
            </p>

            <div className="modal-actions">
              <button
                className="waiter-btn"
                onClick={() => setReleaseModal({ open: false, tableNo: null })}
              >
                Cancel
              </button>

              <button
                className="waiter-btn danger"
                onClick={async () => {
                  try {
                    await api(`/tables/${releaseModal.tableNo}`, {
                      method: "DELETE",
                    });

                    socket.emit("refreshOrders");
                  } finally {
                    setReleaseModal({ open: false, tableNo: null });
                  }
                }}
              >
                🔓 Release
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
