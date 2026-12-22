import type { ReactNode } from 'react'
import { matchPath } from './router'
import { EditorScreen } from './editor/EditorScreen'
import { EntryScreen } from './screens/EntryScreen'
import { SearchScreen } from './screens/SearchScreen'
import { CalendarScreen } from './screens/CalendarScreen'
import { VaccinesScreen } from './health/VaccinesScreen'
import { ProfileScreen } from './screens/ProfileScreen'
import { AddChildScreen } from './screens/AddChildScreen'
import { PapersScreen } from './papers/PapersScreen'
import { AidScreen } from './papers/Aids'
import { FichaScreen } from './health/FichaScreen'
import { ConsultationsScreen } from './health/ConsultationsScreen'
import { MedicationsScreen } from './health/MedicationsScreen'
import { ContactsScreen } from './papers/ContactsScreen'
import { GrowthScreen } from './growth/GrowthScreen'
import { SleepScreen } from './sleep/SleepScreen'
import { SleepGuideScreen } from './sleep/SleepGuideScreen'
import { SettingsScreen } from './settings/SettingsScreen'
import { NotificationsScreen } from './settings/NotificationsScreen'
import { FeedingScreen } from './food/FeedingScreen'
import { FoodScreen } from './food/FoodScreen'
import { FeedingGuideScreen } from './food/FeedingGuideScreen'
import { GuideArticleScreen } from './guides/Article'
import { MonthsScreen } from './memories/MonthsScreen'
import { MonthScreen } from './memories/MonthScreen'
import { LettersScreen, MomentsScreen, VoiceScreen } from './memories/collections'
import { DevelopmentScreen } from './memories/DevelopmentScreen'
import { WordsScreen } from './memories/WordsScreen'
import { InterviewsScreen } from './memories/InterviewsScreen'
import { AlbumsScreen } from './albums/AlbumsScreen'
import { StorageScreen } from './storage/StorageScreen'
import { BackupScreen } from './settings/BackupScreen'
import { SyncScreen } from './settings/SyncScreen'
import { DeviceScreen } from './settings/DeviceScreen'
import { UpdatesScreen } from './settings/UpdatesScreen'
import { DemoScreen } from './settings/DemoScreen'
import { DailyScreen } from './memories/DailyScreen'
import { AlbumScreen } from './albums/AlbumScreen'
import { TogetherScreen } from './memories/TogetherScreen'
import { CameraScreen } from './memories/CameraScreen'
import { PhotoChoiceScreen } from './memories/PhotoChoiceScreen'
import { ArchiveScreen } from './memories/ArchiveScreen'
import { ConversationScreen } from './assistant/ConversationScreen'
import { AssistantScreen } from './settings/AssistantScreen'
import { AssistantNoticeScreen } from './settings/AssistantNoticeScreen'
import { DoubtsScreen } from './doubts/DoubtsScreen'
import { PediatricianScreen } from './pediatrician/PediatricianScreen'

/**
 * La clase de cada ruta (encargo 002, D84; inventario M1):
 * - `sheet`: se abre en una hoja sobre lo que había (SU-09): un registro se ve, se edita o se apunta sin perder de vista
 *   la lista; sube y se cierra arrastrándola hacia abajo.
 * - `cover`: una cubierta a pantalla completa con su propia barra (la cámara): sube y se cierra con su cruz o con atrás.
 * - sin nada: una pantalla, que entra de lado con el eje X de M3 y se va con atrás.
 */
export type Surface = 'screen' | 'sheet' | 'cover'
export const ROUTES: { path: string; render: () => ReactNode; sheet?: boolean; cover?: boolean }[] = [
  { path: '/registro/:id', render: () => <EntryScreen />, sheet: true },
  { path: '/nuevo/:type', render: () => <EditorScreen />, sheet: true },
  { path: '/editar/:id', render: () => <EditorScreen />, sheet: true },
  { path: '/buscar', render: () => <SearchScreen /> },
  { path: '/calendario', render: () => <CalendarScreen /> },
  { path: '/vacunas', render: () => <VaccinesScreen /> },
  { path: '/perfil', render: () => <ProfileScreen /> },
  { path: '/hijo-nuevo', render: () => <AddChildScreen /> },
  { path: '/papeles', render: () => <PapersScreen /> },
  { path: '/ayudas', render: () => <PapersScreen initialTab="ayudas" /> },
  { path: '/ayudas/:id', render: () => <AidScreen /> },
  { path: '/ficha', render: () => <FichaScreen /> },
  { path: '/consultas', render: () => <ConsultationsScreen /> },
  { path: '/medicacion', render: () => <MedicationsScreen /> },
  { path: '/contactos', render: () => <ContactsScreen /> },
  { path: '/crecimiento', render: () => <GrowthScreen /> },
  { path: '/sueno', render: () => <SleepScreen /> },
  { path: '/sueno/guia', render: () => <SleepGuideScreen /> },
  { path: '/ajustes', render: () => <SettingsScreen /> },
  { path: '/avisos', render: () => <NotificationsScreen /> },
  { path: '/alimentacion', render: () => <FeedingScreen /> },
  { path: '/alimentacion/guia', render: () => <FeedingGuideScreen /> },
  { path: '/guia/:id', render: () => <GuideArticleScreen /> },
  { path: '/alimento/:id', render: () => <FoodScreen /> },
  // Recuerdos (D32)
  { path: '/recuerdos/meses', render: () => <MonthsScreen /> },
  { path: '/recuerdos/primer-mes', render: () => <DailyScreen /> },
  { path: '/recuerdos/mes/:n', render: () => <MonthScreen /> },
  { path: '/recuerdos/momentos', render: () => <MomentsScreen /> },
  { path: '/recuerdos/hitos', render: () => <DevelopmentScreen /> },
  { path: '/recuerdos/cartas', render: () => <LettersScreen /> },
  { path: '/recuerdos/voz', render: () => <VoiceScreen /> },
  { path: '/recuerdos/palabras', render: () => <WordsScreen /> },
  { path: '/recuerdos/entrevistas', render: () => <InterviewsScreen /> },
  // Álbumes (D34)
  { path: '/recuerdos/albumes', render: () => <AlbumsScreen /> },
  { path: '/recuerdos/album', render: () => <AlbumScreen /> },
  { path: '/recuerdos/juntas', render: () => <TogetherScreen /> },
  { path: '/recuerdos/camara', render: () => <CameraScreen />, cover: true },
  { path: '/recuerdos/foto', render: () => <PhotoChoiceScreen /> },
  { path: '/ajustes/archivo', render: () => <ArchiveScreen /> },
  { path: '/ajustes/copia', render: () => <BackupScreen /> },
  { path: '/ajustes/sincronizar', render: () => <SyncScreen /> },
  { path: '/ajustes/movil', render: () => <DeviceScreen /> },
  { path: '/ajustes/actualizaciones', render: () => <UpdatesScreen /> },
  { path: '/ajustes/prueba', render: () => <DemoScreen /> },
  { path: '/ajustes/almacenamiento', render: () => <StorageScreen /> },
  // El asistente (005): la conversación, una pantalla (P6 la llena).
  { path: '/asistente', render: () => <ConversationScreen /> },
  // P7: sus ajustes, el aviso previo de cada proveedor y las dudas guardadas.
  { path: '/ajustes/asistente', render: () => <AssistantScreen /> },
  { path: '/ajustes/asistente/aviso/:provider', render: () => <AssistantNoticeScreen /> },
  { path: '/dudas', render: () => <DoubtsScreen /> },
  // 006 P6: el resumen para el pediatra, una pantalla de consulta (`?cita=<id>` desde una visita futura).
  { path: '/pediatra', render: () => <PediatricianScreen /> },
]

/** La clase de superficie de una ruta (las que no se conocen, pantalla). */
export function surfaceOf(path: string): Surface {
  for (const r of ROUTES) {
    if (matchPath(r.path, path)) return r.sheet ? 'sheet' : r.cover ? 'cover' : 'screen'
  }
  return 'screen'
}
