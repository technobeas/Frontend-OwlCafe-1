import React, { useEffect, useState } from "react";
import socket from "../socket";
import "./Menu.css";
import api from "../api";

export default function Menu({ takeawayToken }) {
  const isTakeaway = window.location.pathname === "/takeaway";

  const params = new URLSearchParams(window.location.search);
  const tableToken = params.get("token");

  // useEffect(() => {
  //   if (!tableToken) {
  //     alert("Please scan the QR on your table");
  //     window.location.href = "/invalid";
  //     return;
  //   }

  //   localStorage.setItem("tableToken", tableToken);
  // }, []);

  useEffect(() => {
    // 🥡 TAKEAWAY: skip table QR validation
    if (isTakeaway) return;

    if (!tableToken) {
      alert("Please scan the QR on your table");
      window.location.href = "/invalid";
      return;
    }

    localStorage.setItem("tableToken", tableToken);
  }, [isTakeaway, tableToken]);

  const tableFromQR = window.location.pathname.split("/")[2];

  const [tableNo, setTableNo] = useState(
    tableFromQR || localStorage.getItem("tableNo") || "",
  );
  const [orderType] = useState(tableFromQR ? "dine-in" : "takeaway");

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [placingOrder, setPlacingOrder] = useState(false);
  const [totalPages, setTotalPages] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [modalMessage, setModalMessage] = useState("");

  // "menu" | "cart" | "order"
  const [activeOrder, setActiveOrder] = useState(null);

  // const [showSplash, setShowSplash] = useState(true);
  // const [loadingProgress, setLoadingProgress] = useState(0);
  const [showSplash, setShowSplash] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const splashStartRef = React.useRef(Date.now());

  const loadingMessages = [
    "Brewing your menu… ☕",
    "Heating the oven… 🔥",
    "Plating dishes… 🍽",
    "Almost ready… ✨",
  ];
  const [messageIndex, setMessageIndex] = useState(0);

  const getOrderStatusText = (status) => {
    switch (status) {
      case "pending":
        return "🕒 Order placed";
      case "making":
        return "👨‍🍳 Being prepared";
      case "ready":
        return "🍽 Ready to serve";
      case "completed":
        return "✅ Order completed";
      default:
        return "";
    }
  };

  const fetchTakeawayOrder = async () => {
    try {
      const order = await api("/takeaway/active", {
        headers: {
          "x-takeaway-token": takeawayToken,
        },
      });

      if (order) {
        setActiveOrder(order);
        setCart([]); // 🔒 lock cart
        setDrawerOpen(true); // show order
      }
    } catch {
      // no active order → normal cart mode
    }
  };

  const [cart, setCart] = useState(
    JSON.parse(localStorage.getItem("cart")) || [],
  );
  const [orderId, setOrderId] = useState(localStorage.getItem("orderId"));
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isOnline = navigator.onLine;

  const popularProducts = products.filter((p) => p.isPopular && p.isAvailable);
  const visibleProducts = products.filter(
    (p) =>
      p.isAvailable && (!selectedCategory || p.category === selectedCategory),
  );

  /* ================= EFFECTS (UNCHANGED) ================= */
  useEffect(() => {
    if (tableNo) localStorage.setItem("tableNo", tableNo);
  }, [tableNo]);

  useEffect(() => {
    if (
      selectedCategory &&
      !categories.some((c) => c.title === selectedCategory && c.isActive)
    ) {
      setSelectedCategory("");
    }
  }, [categories]);

  useEffect(() => {
    if (!showSplash) return;

    const interval = setInterval(() => {
      setMessageIndex((i) => (i + 1) % loadingMessages.length);
    }, 10000);

    return () => clearInterval(interval);
  }, [showSplash]);

  useEffect(() => {
    if (!showSplash) return;

    const maxTimer = setTimeout(() => {
      setShowSplash(false);
      setShowSkeleton(true);
    }, 30000); // MAX 30s

    return () => clearTimeout(maxTimer);
  }, [showSplash]);

  const fetchProducts = async () => {
    try {
      const data = await api(
        `/products?search=${search}&category=${selectedCategory}&page=${page}`,
      );

      setProducts(data.products);
      setTotalPages(data.totalPages);

      const elapsed = Date.now() - splashStartRef.current;
      const remaining = Math.max(2000 - elapsed, 0);

      setTimeout(() => {
        setShowSplash(false);
        setShowSkeleton(false);
      }, remaining);
    } catch {
      console.error("Products not fetched yet");
    }
  };

  useEffect(() => {
    if (isTakeaway && takeawayToken) {
      fetchTakeawayOrder();
    }
  }, [isTakeaway, takeawayToken]);

  useEffect(() => {
    fetchProducts();
  }, [search, selectedCategory, page]);

  useEffect(() => {
    api("/categories").then(setCategories);
  }, []);

  useEffect(() => {
    socket.on("menuUpdated", fetchProducts);
    return () => socket.off("menuUpdated", fetchProducts);
  }, []);

  useEffect(() => {
    socket.on("categoriesUpdated", () => {
      api("/categories").then(setCategories);
    });

    return () => socket.off("categoriesUpdated");
  }, []);

  useEffect(() => {
    socket.on("updateMenuAvailability", (product) => {
      setProducts((prev) =>
        prev.map((p) => (p._id === product._id ? product : p)),
      );
    });
    return () => socket.off("updateMenuAvailability");
  }, []);

  // useEffect(() => {
  //   if (!orderId) return;

  //   api(`/orders/${orderId}`)
  //     .then((order) => {
  //       if (!order || order.status === "served") {
  //         localStorage.removeItem("orderId");
  //         setOrderId(null);
  //       }
  //     })
  //     .catch(() => {
  //       localStorage.removeItem("orderId");
  //       setOrderId(null);
  //     });
  // }, []);

  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    const savedTable = localStorage.getItem("tableNo");
    if (savedTable && savedTable !== tableNo) {
      localStorage.removeItem("orderId");
      setOrderId(null);
      setCart([]);
    }
  }, [tableNo]);

  useEffect(() => {
    socket.on("productsUpdated", fetchProducts);

    return () => socket.off("productsUpdated", fetchProducts);
  }, [fetchProducts]);

  // useEffect(() => {
  //   fetchActiveOrder();
  //   socket.on("refreshOrders", fetchActiveOrder);
  //   return () => socket.off("refreshOrders", fetchActiveOrder);
  // }, [orderId]);

  useEffect(() => {
    fetchActiveOrder();
    socket.on("refreshOrders", fetchActiveOrder);
    return () => socket.off("refreshOrders", fetchActiveOrder);
  }, [orderId, isTakeaway, takeawayToken]);

  /* ================= CART LOGIC (UNCHANGED) ================= */
  const addToCart = (product) => {
    if (activeOrder?.status === "ready") {
      openModal(
        "Order Locked",
        "Your order is already ready.\nYou cannot add new items.",
      );
      return;
    }

    setCart((prev) => {
      const exists = prev.find((p) => p._id === product._id);
      if (exists) {
        return prev.map((p) =>
          p._id === product._id ? { ...p, qty: p.qty + 1 } : p,
        );
      }
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const increaseQty = (id) =>
    setCart((prev) =>
      prev.map((p) => (p._id === id ? { ...p, qty: p.qty + 1 } : p)),
    );

  const decreaseQty = (id) =>
    setCart((prev) =>
      prev
        .map((p) => (p._id === id ? { ...p, qty: p.qty - 1 } : p))
        .filter((p) => p.qty > 0),
    );

  const removeFromCart = (id) =>
    setCart((prev) => prev.filter((p) => p._id !== id));

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);

  const openModal = (title, message) => {
    setModalTitle(title);
    setModalMessage(message);
    setShowModal(true);
  };

  // const checkout = async () => {

  //   if (activeOrder?.status === "completed") {
  //     openModal(
  //       "Order Completed",
  //       "Please re-scan the QR code to start a new order."
  //     );
  //     return;
  //   }

  //   if (!isOnline) return alert("Offline: Checkout disabled");
  //   if (!cart.length) return;
  //   if (placingOrder) return;

  //   setPlacingOrder(true);

  //   try {
  //     // 1️⃣ TRY ADD-ON (ONLY IF QR CUSTOMER)
  //     if (tableFromQR) {
  //       try {
  //         await api("/orders/addon/by-table", {
  //           method: "PUT",
  //           body: {
  //             items: cart,
  //           },
  //         });

  //         socket.emit("refreshOrders");
  //         setCart([]);
  //         return;
  //       } catch (err) {
  //         // 🔒 ORDER READY / LOCKED
  //         if (err?.status === 400) {
  //           openModal(
  //             "Order Locked",
  //             "Your order is already ready.\nYou cannot add new items."
  //           );
  //           return;
  //         }

  //         // ❌ No active order → continue to create new
  //         if (err?.status !== 404) throw err;
  //       }
  //     }

  //     // 2️⃣ CREATE NEW ORDER (QR CUSTOMER ONLY)
  //     const order = await api("/orders", {
  //       method: "POST",
  //       body: {
  //         orderType,
  //         items: cart,
  //         total,
  //       },
  //     });

  //     localStorage.setItem("orderId", order._id);
  //     setOrderId(order._id);
  //     socket.emit("refreshOrders");
  //     setCart([]);
  //   } catch (err) {
  //     if (err?.status === 409) {
  //       openModal(
  //         "Table Occupied",
  //         "This table already has an active order.\nPlease contact staff."
  //       );
  //     }
  //   } finally {
  //     setPlacingOrder(false);
  //   }
  // };

  const checkout = async () => {
    if (!isOnline) return alert("Offline: Checkout disabled");
    if (!cart.length) return;
    if (placingOrder) return;

    setPlacingOrder(true);

    try {
      /* ============================= */
      /* 🥡 TAKEAWAY (COUNTER MODE) */
      /* ============================= */
      if (isTakeaway) {
        // await api("/takeaway", {
        //   method: "POST",
        //   headers: {
        //     "x-takeaway-token": takeawayToken,
        //   },
        //   body: {
        //     items: cart,
        //     total,
        //   },
        // });

        const order = await api("/takeaway", {
          method: "POST",
          headers: {
            "x-takeaway-token": takeawayToken,
          },
          body: {
            items: cart,
            total,
          },
        });

        // 🔥 HARD RESET FOR NEXT CUSTOMER
        setCart([]);
        setActiveOrder(null);
        setOrderId(null);
        setDrawerOpen(false);

        localStorage.removeItem("takeawayToken");

        openModal(
          "Order Placed",
          `🥡 Takeaway Order No: #${order.orderNo}\n\nPlease show this number at the counter.`,
        );

        socket.emit("refreshOrders");
        return;
      }

      /* ============================= */
      /* 🍽 DINE-IN (UNCHANGED) */
      /* ============================= */

      // 1️⃣ TRY ADD-ON
      if (tableFromQR) {
        try {
          await api("/orders/addon/by-table", {
            method: "PUT",
            body: { items: cart },
          });

          setCart([]);
          socket.emit("refreshOrders");
          return;
        } catch (err) {
          if (err?.status === 400) {
            openModal(
              "Order Locked",
              "Your order is already ready.\nYou cannot add new items.",
            );
            return;
          }
          if (err?.status !== 404) throw err;
        }
      }

      // 2️⃣ CREATE NEW DINE-IN ORDER
      const order = await api("/orders", {
        method: "POST",
        body: {
          orderType,
          items: cart,
          total,
        },
      });

      localStorage.setItem("orderId", order._id);
      setOrderId(order._id);
      setCart([]);
      socket.emit("refreshOrders");
    } finally {
      setPlacingOrder(false);
    }
  };

  const clearOrderSession = (showRescanModal = false) => {
    localStorage.removeItem("orderId");
    localStorage.removeItem("cart");
    localStorage.removeItem("tableNo");

    setOrderId(null);
    setActiveOrder(null);
    setCart([]);
    setDrawerOpen(false);

    if (showRescanModal) {
      openModal(
        "Start a New Order",
        "Please re-scan the QR code on your table to place a new order.",
      );
    }
  };

  const fetchActiveOrder = async () => {
    if (!orderId) return;

    try {
      if (isTakeaway) {
        const order = await api("/takeaway/active", {
          headers: {
            "x-takeaway-token": takeawayToken,
          },
        });

        setActiveOrder(order);
        return;
      }

      // 🍽 DINE-IN (existing logic)
      if (!orderId) return;

      const order = await api(`/orders/${orderId}`);
      setActiveOrder(order);

      if (order.status === "ready" && orderId) {
        setDrawerOpen(true);
      }

      // 🔒 lock adding items if ready
      if (order.status === "ready") {
        setCart([]);
      }

      // 🧹 order completed → reset
      // if (order.status === "served" && order.paid) {
      //   clearOrderSession();
      // }

      if (order.status === "served" && order.paid) {
        clearOrderSession();
        setDrawerOpen(false);
        return;
      }
    } catch {
      clearOrderSession();
    }
  };

  const callWaiter = () => {
    if (!isOnline) return alert("Offline");
    if (!tableNo) return alert("Table number missing");
    socket.emit("callWaiter", { tableNo, source: "menu" });
  };

  /* ================= UI ================= */
  return (
    <>
      {showSplash && (
        <div className="splash">
          <div className="splash-card">
            <img src="/owl-logo.webp" alt="OWL Cafe" className="splash-logo" />

            <h1>OWL Cafe</h1>
            <p>{loadingMessages[messageIndex]}</p>

            <div className="loader">
              <span />
              <span />
              <span />
            </div>

            {/* <div className="progress">
              <div style={{ width: `${loadingProgress}%` }} />
            </div> */}
          </div>
        </div>
      )}

      <header className="hero">
        <div className="hero-left">
          <img className="hero-image" src="/owl-logo.webp" alt="OWL Cafe" />
          <div className="hero-text">
            <div className="brand">OWL Cafe</div>
            <div className="tagline">Warm Cups. Quiet Nights</div>
          </div>
        </div>

        <button
          className="hero-cart"
          aria-label="Open cart"
          onClick={() => {
            if (placingOrder) return;
            setDrawerOpen(true);
          }}
        >
          🛒
          {(cartCount > 0 || activeOrder) && (
            <span className="cart-count">{activeOrder ? "•" : cartCount}</span>
          )}
        </button>
      </header>

      <main>
        {/* {!tableFromQR && (
          <div className="search-wrap">
            <input
              placeholder="Enter Table No"
              value={tableNo}
              onChange={(e) => setTableNo(e.target.value)}
            />
          </div>
        )} */}

        {!isTakeaway && !tableFromQR && (
          <div className="search-wrap">
            <input
              placeholder="Enter Table No"
              value={tableNo}
              onChange={(e) => setTableNo(e.target.value)}
            />
          </div>
        )}

        <div className="search-wrap">
          <input
            placeholder="Search items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {popularProducts.length > 0 && (
          <section>
            <div className="section-heading">
              <h2>Popular</h2>
              <small>Staff picks</small>
            </div>

            <div className="popular-row no-scrollbar">
              {popularProducts.map((p) => (
                <div key={p._id} className="popular-card">
                  <div className="img-wrap">
                    <img src={p.image} alt={p.title} />

                    <div className="price-pill">₹{p.price}</div>

                    {p.orderCount > 0 && (
                      <div className="badge hot">🔥 {p.orderCount}</div>
                    )}
                  </div>

                  <div className="card-body">
                    <h4 className="title">{p.title}</h4>

                    {/* {p.description && <p className="desc">{p.description}</p>} */}

                    <div className="meta">
                      {/* {p.makingTime && (
                        <span className="meta-item">⏱ {p.makingTime} min</span>
                      )} */}

                      {/* {p.ingredients?.length > 0 && (
                        <span className="meta-item">
                          🧂 {p.ingredients.slice(0, 3).join(", ")}
                        </span>
                      )} */}
                    </div>
                    <button
                      className="add-btn"
                      disabled={
                        activeOrder?.status === "ready" ||
                        activeOrder?.status === "completed"
                      }
                      onClick={() => addToCart(p)}
                    >
                      {activeOrder?.status === "ready" ? "Order Locked" : "Add"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* {activeOrder?.status === "served" && (
          <button className="primary" onClick={clearOrderSession}>
            Create New Order
          </button>
        )} */}

        {activeOrder?.status === "served" && (
          <button className="primary" onClick={() => clearOrderSession(true)}>
            Create New Order
          </button>
        )}

        <div className="category-container no-scrollbar">
          {/* ALL */}
          <button
            className={`category-btn ${
              selectedCategory === "" ? "active" : ""
            }`}
            onClick={() => setSelectedCategory("")}
          >
            <div className="category-circle">🍽</div>
            <div className="category-label">All</div>
          </button>

          {/* CATEGORIES */}
          {categories
            .filter((c) => c.isActive !== false)
            .map((cat) => (
              <button
                key={cat._id}
                className={`category-btn ${
                  selectedCategory === cat.title ? "active" : ""
                }`}
                onClick={() => setSelectedCategory(cat.title)}
              >
                <div className="category-circle">
                  <img src={cat.image} alt={cat.title} />
                </div>
                <div className="category-label">{cat.title}</div>
              </button>
            ))}
        </div>

        <button className="ghost-btn" onClick={callWaiter}>
          🔔 Call Waiter
        </button>

        {showSkeleton ? (
          <MenuSkeleton />
        ) : (
          <div className="grid">
            {visibleProducts.map((p) => (
              <div key={p._id} className="menu-card">
                <div className="img-wrap">
                  <img src={p.image} alt={p.title} />
                </div>

                <div className="card-body">
                  <h4 className="title">{p.title}</h4>

                  {/* optional */}
                  {/* {p.description && <p className="desc">{p.description}</p>} */}

                  {/* <div className="meta">
                    {p.ingredients?.length > 0 && (
                      <span className="meta-item">
                        🧂 {p.ingredients.slice(0, 3).join(", ")}
                      </span>
                    )}
                  </div> */}

                  <div className="bottom-row">
                    <div className="bottom-left">
                      {/* <span className="menu-price">₹{p.price}</span> */}
                      {p.makingTime && (
                        <span className="time">⏱ {p.makingTime} min</span>
                      )}
                      {p.orderCount > 0 && (
                        <span className="order-count">
                          🔥 {p.orderCount} ordered
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    className="add-btn"
                    disabled={
                      activeOrder?.status === "ready" ||
                      activeOrder?.status === "completed"
                    }
                    onClick={() => addToCart(p)}
                  >
                    {activeOrder?.status === "ready" ? "Order Locked" : "Add"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* <div className="pagination">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Prev
          </button>
          <span>{page}</span>
          <button onClick={() => setPage(page + 1)}>Next</button>
        </div> */}

        <div className="pagination">
          <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
            Prev
          </button>

          {/* {Array.from({ length: totalPages }, (_, i) => i + 
          
          1).map((num) => (
            <button
              key={num}
              className={num === page ? "active" : ""}
              onClick={() => setPage(num)}
            >
              {num}
            </button>
          ))} */}

          {Array.from({ length: totalPages }).map((_, i) => {
            const num = i + 1;
            return (
              <button
                key={`page-${num}`}
                className={num === page ? "active" : ""}
                onClick={() => setPage(num)}
              >
                {num}
              </button>
            );
          })}

          <button
            disabled={page === totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      </main>

      {drawerOpen && (
        <>
          <div className="overlay" onClick={() => setDrawerOpen(false)} />
          <aside className="drawer open">
            <div className="drawer-header">
              <h3 className="drawer-title">
                {activeOrder
                  ? activeOrder.orderNo
                    ? `Order #${activeOrder.orderNo}`
                    : "Your Order"
                  : "Your Cart"}
              </h3>

              <button
                className="drawer-close"
                onClick={() => setDrawerOpen(false)}
              >
                ✖
              </button>
            </div>

            <div className="drawer-body">
              {/* 🟢 ORDER MODE */}
              {activeOrder &&
              activeOrder.status !== "completed" &&
              cart.length === 0 ? (
                <>
                  <div className="order-card">
                    <div className={`order-status ${activeOrder.status}`}>
                      {getOrderStatusText(activeOrder.status)}
                    </div>

                    <ul className="order-items">
                      {activeOrder.items.map((i) => (
                        <li key={i._id}>
                          <span className="item-name">{i.title}</span>
                          <span className="item-qty">× {i.qty}</span>
                        </li>
                      ))}

                      {activeOrder.addOns?.flatMap((a) =>
                        a.items.map((i) => (
                          <li key={i._id} className="addon">
                            <span className="item-name">+ {i.title}</span>
                            <span className="item-qty">× {i.qty}</span>
                          </li>
                        )),
                      )}
                    </ul>

                    <div className="order-total">
                      Total <span>₹{activeOrder.total}</span>
                    </div>
                  </div>

                  {/* ADD MORE (only if not ready) */}
                  {(activeOrder.status === "pending" ||
                    activeOrder.status === "making") && (
                    <button
                      className="add-more-footer"
                      onClick={() => setDrawerOpen(false)}
                    >
                      ➕ Add More Items
                    </button>
                  )}

                  {/* READY STATE */}
                  {activeOrder.status === "ready" && (
                    <p className="locked-msg">
                      🔒 Order is ready. Please wait for service.
                    </p>
                  )}

                  {/* SERVED */}
                  {activeOrder.status === "served" && (
                    // <button className="drawer-cta" onClick={clearOrderSession}>
                    //   Create New Order
                    // </button>

                    <button
                      className="drawer-cta"
                      onClick={() => clearOrderSession(true)}
                    >
                      Create New Order
                    </button>
                  )}
                </>
              ) : (
                /* 🟡 CART MODE */
                <>
                  {cart.map((item) => (
                    <div key={item._id} className="cart-item">
                      <div className="thumb">
                        <img src={item.image} alt={item.title} />
                      </div>

                      <div className="meta">
                        <div className="title">{item.title}</div>
                        <div className="small">
                          ₹{item.price} × {item.qty}
                        </div>

                        <div className="qty-control">
                          <button onClick={() => decreaseQty(item._id)}>
                            -
                          </button>
                          <span>{item.qty}</span>
                          <button onClick={() => increaseQty(item._id)}>
                            +
                          </button>
                        </div>
                      </div>

                      <button
                        className="remove"
                        onClick={() => removeFromCart(item._id)}
                      >
                        ✖
                      </button>
                    </div>
                  ))}
                </>
              )}
            </div>

            <div className="checkout-wrap">
              {cart.length > 0 && activeOrder?.status !== "completed" && (
                <>
                  <strong>Total: ₹{total}</strong>
                  <button
                    className="drawer-cta"
                    disabled={!cart.length || placingOrder}
                    onClick={checkout}
                  >
                    {placingOrder ? "Placing..." : "Place Order"}
                  </button>
                </>
              )}
            </div>
          </aside>
        </>
      )}

      {showModal && (
        <>
          <div className="overlay" onClick={() => setShowModal(false)} />

          <div className="modal">
            <h3>{modalTitle}</h3>

            <p style={{ whiteSpace: "pre-line" }}>{modalMessage}</p>

            <button className="modal-btn" onClick={() => setShowModal(false)}>
              OK
            </button>
          </div>
        </>
      )}
    </>
  );
}

function MenuSkeleton() {
  return (
    <div className="grid">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div key={i} className="card skeleton-card">
          <div className="skeleton-img" />
          <div className="skeleton-line short" />
          <div className="skeleton-line" />
        </div>
      ))}
    </div>
  );
}
