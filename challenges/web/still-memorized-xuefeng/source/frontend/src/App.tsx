import { ChallengePage } from './pages/ChallengePage'
import { httpSource } from './challenge/httpSource'
// import { mockSource } from './challenge/mockSource'
import { useChallenge } from './hooks/useChallenge'
import './App.css'

/**
 * 应用入口：把真实数据源接到页面。
 *
 * 页面通过 `useChallenge(httpSource)` 拉取 `GET /api/progress`（带 cookie），
 * 拿到当前会话已触发的状态码并点亮对应格子。
 *
 * 本地想在没有后端时看页面：把 `httpSource` 换成 `mockSource` 即可
 */
function App() {
  const challenge = useChallenge(httpSource)

  return <ChallengePage challenge={challenge} />
}

export default App