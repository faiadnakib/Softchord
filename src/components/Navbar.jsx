
import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Navbar.css";

function Navbar() {
  const { user, logout, loading } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    const { error } = await logout();

    if (error) {
      console.error("Logout failed:", error.message);
      return;
    }

    navigate("/login");
  };

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-logo">
        SoftChord<span>.</span>
      </Link>

      <div className="navbar-links">
        <Link to="/">Home</Link>
        <Link to="/discover">Discover</Link>
        <Link to="/playlists">Playlists</Link>
        <Link to="/about">About</Link>
      </div>

      <div className="navbar-actions">
        {!loading && (
          user ? (
            <>
              <span className="navbar-user">
                {user.email}
              </span>

              <button
                type="button"
                className="login-btn"
                onClick={handleLogout}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="login-btn">
                Login
              </Link>

              <Link to="/signup" className="signup-btn">
                Sign Up
              </Link>
            </>
          )
        )}
      </div>
    </nav>
  );
}

export default Navbar;
