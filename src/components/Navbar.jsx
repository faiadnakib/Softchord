import { Link } from "react-router-dom";
import "./Navbar.css"; // optional, create later

function Navbar() {
  return (
    <nav className="navbar">
      <div className="logo">SoftChord</div>

      <ul className="nav-links">
        <li><Link to="/">Home</Link></li>
        <li><Link to="/about">About Us</Link></li>
        <li><Link to="/services">Services</Link></li>
        <li><Link to="/works">Our Works</Link></li>
      </ul>

      <div className="auth-buttons">
        <Link to="/login" className="login-btn">Login</Link>
        <Link to="/signup" className="signup-btn">Sign Up</Link>
      </div>
    </nav>
  );
}

export default Navbar;
