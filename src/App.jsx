import { Navigate, Route, Routes } from 'react-router-dom';
import Home from './pages/Home.jsx';
import Board from './pages/Board.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/board/:roomId" element={<Board />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
