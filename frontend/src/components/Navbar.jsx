import { NavLink } from 'react-router-dom';
import styles from './Navbar.module.css';

const SECTIONS = ['home', 'world', 'technology', 'science', 'arts'];

export default function Navbar() {
  return (
    <nav className={styles.nav} aria-label="Sezioni">
      {SECTIONS.map((s) => (
        <NavLink
          key={s}
          to={s === 'home' ? '/' : `/section/${s}`}
          className={({ isActive }) =>
            isActive ? `${styles.link} ${styles.active}` : styles.link
          }
        >
          {s}
        </NavLink>
      ))}
      <NavLink
        to="/search"
        className={({ isActive }) =>
          isActive ? `${styles.link} ${styles.active}` : styles.link
        }
      >
        Cerca
      </NavLink>
    </nav>
  );
}
