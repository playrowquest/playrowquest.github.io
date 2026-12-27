import { lazy, Suspense, useEffect } from 'react'
import { DEFAULT_AVATAR } from '../content/avatar'
import { worldById, WORLDS } from '../content/worlds'
import { completedIn, isWorldOpen } from '../domain/progression/profile'
import { useAppState, useProfile, useReducedMotion, useRoute } from './context'
import { useGamepadMenus } from './hooks/useControls'
import { AvatarScreen } from './screens/AvatarScreen'
import { Connect, DeviceLab } from './screens/Devices'
import { Guide, News } from './screens/Guide'
import { HowItWorks } from './screens/HowItWorks'
import { Knob } from './screens/Knob'
import { Menu, Welcome } from './screens/Menu'
import { Access, Data, Sound } from './screens/Options'
import { Play } from './screens/Play'
import { QuestHub, RealmPage } from './screens/Quest'
import { Badges, Boathouse, Profiles } from './screens/Progress'
import { Analytics, HistoryScreen, Results } from './screens/Results'
import { Campaign, GhostRace, Missions, Skills, Worlds } from './screens/Setup'

const Stage = lazy(() => import('./scene/Stage'))
const drift = () => ({ engine: null, ghostAt: null, strokeRate: 0 })

export function Root() {
  const loaded = useAppState(s => s.loaded), access = useAppState(s => s.settings.access), graphics = useAppState(s => s.settings.play.graphics), neon = useAppState(s => s.settings.play.look === 'neon')
  const profile = useProfile(), route = useRoute(), reduced = useReducedMotion()
  useGamepadMenus(route !== 'play')
  useEffect(() => {
    const root = document.documentElement
    root.style.fontSize = `${access.textScale * 100}%`
    root.dataset.contrast = access.highContrast ? 'high' : 'normal'
    root.dataset.motion = reduced ? 'reduced' : 'full'
  }, [access, reduced])
  useEffect(() => { window.scrollTo(0, 0) }, [route])

  if (!loaded) return null
  const home = !profile || route === 'menu' || !render(route)
  const world = profile ? WORLDS.filter(w => isWorldOpen(profile, w.id)).find(w => completedIn(profile, w.id) < 4) ?? worldById('golden') : worldById('mountain-lake')
  if (!home) return <div className="min-h-dvh" style={route === 'play' ? undefined : { background: 'linear-gradient(#0f3540, #071a1f 26rem)' }}>{render(route)}</div>
  return (
    <div data-look={neon ? 'neon' : 'natural'}>
      <div className="fixed inset-0"><Suspense fallback={null}><Stage key={world.id} world={world} time={profile ? 'day' : 'dawn'} weather={profile ? 'clear' : 'petals'} boat={profile?.boat ?? { hull: 'hull-skiff', paint: 'paint-coral', wake: 'wake-foam', pennant: 'pennant-none' }} avatar={profile?.avatar ?? DEFAULT_AVATAR} read={drift} reduced={reduced} neon={neon} graphics={graphics} /></Suspense>
        <div className="absolute inset-0 bg-gradient-to-t from-deep/85 via-deep/25 to-deep/20" /></div>
      {profile ? <Menu /> : <Welcome />}
    </div>
  )
}

function render(route: string) {
  const [, head = '', rest = ''] = /^([a-z]+)(?:-(.+))?$/.exec(route) ?? []
  switch (head) {
    case 'play': return <Play />
    case 'worlds': return rest === 'lane' || rest === 'explore' || rest === 'recovery' ? <Worlds key={rest} kind={rest} /> : null
    case 'campaign': return <Campaign />
    case 'world': return <Missions worldId={rest} />
    case 'skills': return <Skills />
    case 'ghost': return <GhostRace />
    case 'connect': return <Connect />
    case 'quest': return <QuestHub />
    case 'realm': return rest === 'deep' || rest === 'sky' ? <RealmPage key={rest} realm={rest} /> : null
    case 'guide': return <Guide />
    case 'avatar': return <AvatarScreen />
    case 'making': return <HowItWorks />
    case 'news': return <News />
    case 'knob': return <Knob />
    case 'lab': return <DeviceLab />
    case 'profile': return <Profiles />
    case 'badges': return <Badges />
    case 'boathouse': return <Boathouse />
    case 'history': return <HistoryScreen />
    case 'analytics': return <Analytics />
    case 'results': return <Results key={rest} id={rest} fresh />
    case 'session': return <Results key={rest} id={rest} fresh={false} />
    case 'sound': return <Sound />
    case 'access': return <Access />
    case 'data': return <Data />
    default: return null
  }
}
