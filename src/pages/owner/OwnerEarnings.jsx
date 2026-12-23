import React, { useEffect, useMemo, useState } from "react";
import { getOwnerEarnings } from "../../services/ownerEarningsService";
import "./OwnerEarnings.css";
import { useNavigate } from "react-router-dom";

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const formatDate = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const OwnerEarnings = () => {
  const [data, setData] = useState({
    totalEarnings: 0,
    todayEarnings: 0,
    monthlyEarnings: 0,
    pendingAmount: 0,
    successfulPayments: 0,
    pendingPayments: 0,
    transactions: [],
    monthlyChart: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");
const navigate = useNavigate();
  const loadEarnings = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await getOwnerEarnings();

      setData({
        totalEarnings: response.totalEarnings ?? 0,
        todayEarnings: response.todayEarnings ?? 0,
        monthlyEarnings: response.monthlyEarnings ?? 0,
        pendingAmount: response.pendingAmount ?? 0,
        successfulPayments: response.successfulPayments ?? 0,
        pendingPayments: response.pendingPayments ?? 0,
        transactions: response.transactions ?? [],
        monthlyChart: response.monthlyChart ?? [],
      });
    } catch (err) {
      console.error("Owner earnings error:", err);

      setError(
        err.response?.data?.message ||
        err.response?.data ||
        "Unable to load earnings. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEarnings();
  }, []);

  const filteredTransactions = useMemo(() => {
    return data.transactions.filter((transaction) => {
      const matchesStatus =
        filter === "ALL" || transaction.status === filter;

      const searchText = search.trim().toLowerCase();

      const matchesSearch =
        !searchText ||
        String(transaction.bookingNumber || "")
          .toLowerCase()
          .includes(searchText) ||
        String(transaction.equipmentName || "")
          .toLowerCase()
          .includes(searchText) ||
        String(transaction.farmerName || "")
          .toLowerCase()
          .includes(searchText) ||
        String(transaction.transactionId || "")
          .toLowerCase()
          .includes(searchText);

      return matchesStatus && matchesSearch;
    });
  }, [data.transactions, filter, search]);

  const maxChartAmount = Math.max(
    1,
    ...data.monthlyChart.map((item) => Number(item.amount || 0))
  );

  return (
    <div className="owner-earnings-page">

      <div className="earnings-header">
        <div>
          <span className="earnings-eyebrow">
            OWNER DASHBOARD
          </span>

          <h1>My Earnings</h1>

          <p>
            Track your equipment rental income and payment history.
          </p>
        </div>

        <div className="earnings-header-actions">

  <button
    type="button"
    className="earnings-dashboard-btn"
    onClick={() => navigate("/owner/dashboard")}
  >
    <span>←</span>
    Go to Dashboard
  </button>

  <button
    type="button"
    className="earnings-refresh-btn"
    onClick={loadEarnings}
    disabled={loading}
  >
    <span>↻</span>
    {loading ? "Refreshing..." : "Refresh"}
  </button>

</div>
      </div>

      {error && (
        <div className="earnings-error">
          {error}
          <button onClick={loadEarnings}>Try Again</button>
        </div>
      )}

      <section className="earnings-summary-grid">

        <div className="earnings-summary-card total">
          <div className="earnings-card-top">
            <span className="earnings-card-icon">₹</span>
            <span className="earnings-card-label">
              Total Earnings
            </span>
          </div>

          <h2>{formatCurrency(data.totalEarnings)}</h2>

          <p>Successfully received payments</p>
        </div>

        <div className="earnings-summary-card today">
          <div className="earnings-card-top">
            <span className="earnings-card-icon">☀</span>
            <span className="earnings-card-label">
              Today's Earnings
            </span>
          </div>

          <h2>{formatCurrency(data.todayEarnings)}</h2>

          <p>Payments received today</p>
        </div>

        <div className="earnings-summary-card monthly">
          <div className="earnings-card-top">
            <span className="earnings-card-icon">▣</span>
            <span className="earnings-card-label">
              This Month
            </span>
          </div>

          <h2>{formatCurrency(data.monthlyEarnings)}</h2>

          <p>Successful payments this month</p>
        </div>

        <div className="earnings-summary-card pending">
          <div className="earnings-card-top">
            <span className="earnings-card-icon">◷</span>
            <span className="earnings-card-label">
              Pending Payments
            </span>
          </div>

          <h2>{formatCurrency(data.pendingAmount)}</h2>

          <p>{data.pendingPayments} pending transaction(s)</p>
        </div>

      </section>

      <section className="earnings-content-grid">

        <div className="earnings-panel earnings-chart-panel">
          <div className="earnings-panel-heading">
            <div>
              <h2>Monthly Earnings</h2>
              <p>Your earnings over the last six months</p>
            </div>

            <span className="earnings-chart-indicator">
              Last 6 months
            </span>
          </div>

          {loading ? (
            <div className="earnings-loading">
              Loading chart...
            </div>
          ) : data.monthlyChart.length === 0 ? (
            <div className="earnings-empty">
              No earnings data available.
            </div>
          ) : (
            <div className="earnings-chart">
              {data.monthlyChart.map((item, index) => {
                const amount = Number(item.amount || 0);

                const height =
                  amount === 0
                    ? 3
                    : Math.max(8, (amount / maxChartAmount) * 100);

                return (
                  <div
                    className="earnings-chart-column"
                    key={`${item.month}-${index}`}
                  >
                    <strong>{formatCurrency(amount)}</strong>

                    <div className="earnings-chart-track">
                      <div
                        className="earnings-chart-bar"
                        style={{ height: `${height}%` }}
                      />
                    </div>

                    <span>{item.month}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="earnings-panel earnings-overview-panel">
          <h2>Payment Overview</h2>

          <p className="earnings-overview-subtitle">
            Your transaction summary
          </p>

          <div className="earnings-overview-row">
            <div>
              <span className="earnings-overview-dot success" />
              Successful Payments
            </div>

            <strong>{data.successfulPayments}</strong>
          </div>

          <div className="earnings-overview-row">
            <div>
              <span className="earnings-overview-dot pending" />
              Pending Payments
            </div>

            <strong>{data.pendingPayments}</strong>
          </div>

          <div className="earnings-overview-total">
            <span>Total received</span>
            <strong>{formatCurrency(data.totalEarnings)}</strong>
          </div>
        </div>

      </section>

      <section className="earnings-panel earnings-transactions-panel">

        <div className="earnings-transactions-header">
          <div>
            <h2>Transaction History</h2>
            <p>View payments received for your equipment bookings.</p>
          </div>

          <span className="earnings-transaction-count">
            {filteredTransactions.length} transactions
          </span>
        </div>

        <div className="earnings-filters">

          <input
            type="search"
            placeholder="Search booking, farmer, equipment..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="ALL">All Payments</option>
            <option value="SUCCESS">Successful</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>

        </div>

        {loading ? (
          <div className="earnings-loading">
            Loading transactions...
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="earnings-empty">
            <span>₹</span>
            <h3>No transactions found</h3>
            <p>Your payment records will appear here.</p>
          </div>
        ) : (
          <div className="earnings-table-wrapper">
            <table className="earnings-table">
              <thead>
                <tr>
                  <th>Booking</th>
                  <th>Equipment</th>
                  <th>Farmer</th>
                  <th>Date</th>
                  <th>Payment Method</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {filteredTransactions.map((transaction) => (
                  <tr key={transaction.paymentId}>
                    <td>
                      <strong>
                        {transaction.bookingNumber ||
                          `#${transaction.bookingId}`}
                      </strong>
                    </td>

                    <td>{transaction.equipmentName || "—"}</td>

                    <td>{transaction.farmerName || "—"}</td>

                    <td>{formatDate(transaction.paymentDate)}</td>

                    <td>
                      {(transaction.paymentMethod || "—")
                        .replaceAll("_", " ")}
                    </td>

                    <td className="earnings-amount-cell">
                      {formatCurrency(transaction.amount)}
                    </td>

                    <td>
                      <span
                        className={`earnings-status ${String(
                          transaction.status || ""
                        ).toLowerCase()}`}
                      >
                        {transaction.status || "UNKNOWN"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      </section>

    </div>
  );
};

export default OwnerEarnings;