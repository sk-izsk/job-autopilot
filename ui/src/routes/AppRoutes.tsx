import { PATHS } from '@routes/paths'
import AppliedScreen from '@screens/AppliedScreen'
import HomeScreen from '@screens/HomeScreen'
import JobScreen from '@screens/JobScreen'
import ScoredScreen from '@screens/ScoredScreen'
import SendAllScreen from '@screens/SendAllScreen'
import SettingsScreen from '@screens/SettingsScreen'
import UsageScreen from '@screens/UsageScreen'
import { Navigate, Route, Routes } from 'react-router'

// The address is the part after #, so #717 from an old bookmark still opens job 717.
export const AppRoutes = () => (
  <Routes>
    <Route path={PATHS.home} element={<HomeScreen />} />
    <Route path={PATHS.all} element={<SendAllScreen />} />
    <Route path={PATHS.scored} element={<ScoredScreen />} />
    <Route path={PATHS.applied} element={<AppliedScreen />} />
    <Route path={PATHS.settings} element={<SettingsScreen />} />
    <Route path={PATHS.usage} element={<UsageScreen />} />
    <Route path="/:id" element={<JobScreen />} />
    <Route path="*" element={<Navigate to={PATHS.home} replace />} />
  </Routes>
)
