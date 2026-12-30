import React, { useEffect, useState } from "react";
import api from "../../services/AuthService";
import "./GroupCallInvite.css";

const GroupCallInvite = ({
  onInvite,
  invitedUserIds = [],
  maxParticipants = 4,
}) => {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const search = query.trim();

    if (search.length < 2) {
      setUsers([]);
      setError("");
      return;
    }

    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/users/search", {
          params: { q: search },
        });

        if (!cancelled) {
          setUsers(response.data?.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message || "Unable to search users."
          );
          setUsers([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const handleInvite = (user) => {
    if (typeof onInvite === "function") {
      onInvite(user);
    }
  };

  return (
    <div className="group-invite">
      <div className="group-invite__heading">
        <h3>Add participants</h3>
        <span>Search registered TractorNow users</span>
      </div>

      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search by name or mobile number..."
        className="group-invite__search"
      />

      {loading && (
        <div className="group-invite__status">Searching...</div>
      )}

      {error && (
        <div className="group-invite__error">{error}</div>
      )}

      {!loading && query.trim().length >= 2 && users.length === 0 && !error && (
        <div className="group-invite__status">
          No users found.
        </div>
      )}

      <div className="group-invite__results">
        {users.map((user) => {
          const alreadyInvited = invitedUserIds.includes(user.id);

          return (
            <div className="group-invite__user" key={user.id}>
              {user.profileImage ? (
                <img
                  src={user.profileImage}
                  alt=""
                  className="group-invite__avatar"
                />
              ) : (
                <div className="group-invite__avatar group-invite__avatar--fallback">
                  {user.fullName?.charAt(0)?.toUpperCase() || "U"}
                </div>
              )}

              <div className="group-invite__details">
                <strong>{user.fullName}</strong>
                <span>{user.role}</span>
              </div>

              <button
                type="button"
                disabled={alreadyInvited}
                onClick={() => handleInvite(user)}
                className="group-invite__button"
              >
                {alreadyInvited ? "Invited" : "Invite"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default GroupCallInvite;