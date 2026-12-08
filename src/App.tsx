import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom'
import Home from './routes/Home'
import Login from './routes/Login'
import Gallery from './routes/Gallery'
import { RequireAuth } from './components/auth/RequireAuth'
import { activities } from './routes/activities/activityList'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<RequireAuth />}>
          <Route path="/" element={<Home />} />
          <Route path="/gallery" element={<Gallery />} />
          {activities.map((activity) => (
            <Route key={activity.slug} path={`/activity/${activity.slug}`} element={<activity.component />} />
          ))}
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
