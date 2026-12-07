import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { clearCredentials } from '../features/auth/authSlice';
import {
  fetchFeedFirst,
  fetchIndicators,
  resetFeed,
  resetFilter,
} from '../features/indicators/indicatorsSlice';
import { logoutRequest } from '../api/authApi';
import { assetUrl } from '../utils/asset';
import { ROUTES } from '../routes';

const Navigation: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { isAuthenticated } = useAppSelector((state) => state.auth);

  const handleLogout = async () => {
    // Деавторизация: только axios, состояние в Redux передается вручную
    try {
      await logoutRequest();
    } catch {
      // Сессия на бэкенде могла уже истечь — все равно выходим локально
    }
    dispatch(clearCredentials());
    dispatch(resetFilter());
    dispatch(fetchIndicators({}));
    // Лента привязана к владельцу: после выхода бэкенд уничтожает сессию,
    // поэтому запрашиваем ленту гостя заново.
    dispatch(resetFeed());
    dispatch(fetchFeedFirst());
    navigate(ROUTES.feed);
  };

  return (
    <div className="bottom-navbar">
      <Link
        to={ROUTES.feed}
        className={`nav-item ${location.pathname === ROUTES.feed || location.pathname === ROUTES.root ? 'active' : ''}`}
      >
        <div className="nav-icon-wrapper">
          <img src={assetUrl('images/feed.svg')} alt="Лента" className="nav-icon-img" />
        </div>
        <span className="nav-label">Лента</span>
      </Link>

      {isAuthenticated ? (
        <Link
          to={ROUTES.draft}
          className={`nav-item ${location.pathname === ROUTES.draft ? 'active' : ''}`}
        >
          <div className="nav-icon-wrapper">
            <img src={assetUrl('images/add.svg')} alt="Добавить" className="nav-icon-img" />
          </div>
          <span className="nav-label">Добавить</span>
        </Link>
      ) : (
        <div className="nav-item disabled">
          <div className="nav-icon-wrapper">
            <img src={assetUrl('images/add.svg')} alt="Добавить" className="nav-icon-img" />
          </div>
          <span className="nav-label">Добавить</span>
        </div>
      )}

      <Link to={ROUTES.grid} className={`nav-item ${location.pathname === ROUTES.grid ? 'active' : ''}`}>
        <div className="nav-icon-wrapper">
          <img src={assetUrl('images/grid.svg')} alt="Плитка" className="nav-icon-img" />
        </div>
        <span className="nav-label">Плитка</span>
      </Link>

      {isAuthenticated ? (
        <div className="nav-item" onClick={handleLogout} style={{ cursor: 'pointer' }}>
          <div className="nav-icon-wrapper">
            <img src={assetUrl('images/logout.svg')} alt="Выход" className="nav-icon-img" />
          </div>
          <span className="nav-label">Выход</span>
        </div>
      ) : (
        <Link to={ROUTES.login} className={`nav-item ${location.pathname === ROUTES.login ? 'active' : ''}`}>
          <div className="nav-icon-wrapper">
            <img src={assetUrl('images/login.svg')} alt="Вход" className="nav-icon-img" />
          </div>
          <span className="nav-label">Вход</span>
        </Link>
      )}
    </div>
  );
};

export default Navigation;
