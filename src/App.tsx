import React, { useEffect, useRef } from 'react';
// HashRouter выбран для надёжной работы на GitHub Pages: прямые ссылки
// на вложенные маршруты не требуют 404.html и работают в офлайн-режиме PWA.
import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './App.css';

import { ROUTES } from './routes';
import { useAppDispatch } from './app/hooks';
import { fetchFeedFirst } from './features/indicators/indicatorsSlice';
import Header from './components/Header';
import Navigation from './components/Navigation';
import BiochemicalIndicatorFeedPage from './pages/BiochemicalIndicatorFeedPage';
import BiochemicalIndicatorGridPage from './pages/BiochemicalIndicatorGridPage';
import BiochemicalIndicatorDraftPage from './pages/BiochemicalIndicatorDraftPage';
import UserLoginPage from './pages/UserLoginPage';

const App: React.FC = () => {
  const dispatch = useAppDispatch();
  const feedPreloadedRef = useRef(false);

  // Лента формируется в Redis при загрузке приложения, а не при первом
  // открытии вкладки «Лента»: так гостевая сессия сразу получает набор
  // из 100 карточек (см. GET /api/biochemical-indicators/feed).
  useEffect(() => {
    if (feedPreloadedRef.current) return;
    feedPreloadedRef.current = true;
    dispatch(fetchFeedFirst());
  }, [dispatch]);

  return (
    <Router>
      <div className="mobile-container">
        <Header />

        <main className="app-content">
          <Routes>
            <Route path={ROUTES.root} element={<BiochemicalIndicatorFeedPage />} />
            <Route path={ROUTES.feed} element={<BiochemicalIndicatorFeedPage />} />
            <Route path={ROUTES.grid} element={<BiochemicalIndicatorGridPage />} />
            <Route path={ROUTES.draft} element={<BiochemicalIndicatorDraftPage />} />
            <Route path={ROUTES.login} element={<UserLoginPage />} />
          </Routes>
        </main>

        <Navigation />
      </div>
    </Router>
  );
};

export default App;
