# Las pantallas

Todas las pantallas de Cuaderno, con su número: `__demo.open('15')` abre la 15 en el cuaderno de prueba (`src/dev/demo.ts`) y `scripts/capturas.mjs --solo 1,4,15` la captura. `src/dev/demo.test.ts` comprueba que cada pantalla de `__demo.screens()` está aquí con su nombre. Una pantalla nueva entra en esta lista.

**Revisión**: **completa** es `revisar-pantalla` entera (cinco estados con `__demo`, 375 y 412 px, claro y oscuro, letra al 200 %) y captura; **captura**, la que solo usa componentes compartidos: basta su captura en claro y en oscuro.

**Tratamiento** (de `docs/DISENO.md`): foto (la luz de su foto arriba) · trabajo (escena casi lisa, cristal más opaco) · noche (`[data-night]`, solo lo del sueño) · hoja (material opaco; sube desde abajo y se baja con el dedo, D22) · papel (álbumes) · fuera (nativo).

Las columnas **Paquete** y **Hecho** son del encargo que la pasó a Cristal (001) o del que la creó.

## Pestañas y lo común
| # | Pantalla | Dónde | Tratamiento | Paquete | Revisión | Hecho |
|---|---|---|---|---|---|---|
| 1 | Hoy | `app/hoy/HoyScreen.tsx` | foto | P6 | completa | [x]  026: icono y línea de la sincronización, con `__demo.sync(estado)` |
| 2 | Diario | `app/screens/DiarioScreen.tsx` | trabajo | P7 | completa | [x] |
| 3 | Recuerdos | `app/screens/RecuerdosScreen.tsx` | foto | P7 | completa | [x] |
| 4 | Su pestaña (el bebé) | `app/expediente/ExpedienteScreen.tsx` | foto | P7 | completa | [x] |
| 5 | Barra de pestañas y «+» | `app/Shell.tsx` | cristal con desenfoque | P3 | completa | [x] |
| ~~6~~ | ~~Barra del sueño~~ | `app/sleep/SleepBar.tsx` | noche, con desenfoque | P6 | completa | [x] quitada en el encargo 004 |
| 7 | Avisos con «Deshacer» | `ui/feedback.tsx` | hoja | P4 | completa | [x] |
| 8 | Diálogo de confirmar | `ui/feedback.tsx` | hoja | P4 | completa | [x] |

## Bienvenida
| # | Pantalla | Dónde | Tratamiento | Paquete | Revisión | Hecho |
|---|---|---|---|---|---|---|
| 9 | Traer su cuaderno | `app/screens/Onboarding.tsx` | trabajo | P7 | captura | [x] |
| 10 | Empecemos su cuaderno | `app/screens/Onboarding.tsx` | trabajo | P7 | captura | [x] |

## El sueño
| # | Pantalla | Dónde | Tratamiento | Paquete | Revisión | Hecho |
|---|---|---|---|---|---|---|
| 11 | Bloque del sueño (en Hoy) | `app/hoy/SleepBlock.tsx` | noche | P6 | completa | [x] |
| 12 | Hoja del sueño | `app/sleep/SleepSheet.tsx` | noche | P6 | completa | [x] |
| 13 | Sueño | `/sueno` (`SleepScreen`, `DayPanel`; con `?dia=`) | noche | 029 | completa | [x] |
| 14 | Sueño › Semana | `/sueno?vista=semana` (`WeekPanel`) | noche | 029 | completa | [x] |

## Apuntar y buscar
| # | Pantalla | Dónde | Tratamiento | Paquete | Revisión | Hecho |
|---|---|---|---|---|---|---|
| 15 | Apuntar | `app/capture/CaptureSheet.tsx` | hoja | P4 | completa | [x] |
| 16 | Nuevo y Editar (el formulario) | `/nuevo/:type`, `/editar/:id` | hoja | P4 | completa | [x]  007: «Proponer un pie» en el pie de cada foto de la nota y el hito, con `__demo.memoryDraft({ where: 'pie', state })`; y «Redactar el mes» en la foto del mes, con `__demo.memoryDraft({ where: 'mes', state })` |
| 17 | Registro | `/registro/:id` | hoja | P7 | captura | [x] |
| 18 | Buscar | `/buscar` | trabajo | P7 | captura | [x] |
| 19 | Calendario | `/calendario` | trabajo | P7 | completa | [x] |

## Su salud
| # | Pantalla | Dónde | Tratamiento | Paquete | Revisión | Hecho |
|---|---|---|---|---|---|---|
| 20 | Vacunas | `/vacunas` | trabajo | P7 | completa | [x] |
| 21 | Ficha | `/ficha` | trabajo | P7 | captura | [x] |
| 22 | Consultas | `/consultas` | trabajo | P7 | captura | [x] |
| 23 | Medicación | `/medicacion` | trabajo | P7 | captura | [x] |
| 24 | Médicos y centros | `/contactos` | trabajo | P7 | captura | [x] |
| 25 | Crecimiento | `/crecimiento` | trabajo | P7 | completa | [x] |
| 26 | Dosis de vacuna | `app/health/VaccineDosePicker.tsx` | hoja | P7 | captura | [x] |

## Alimentación
| # | Pantalla | Dónde | Tratamiento | Paquete | Revisión | Hecho |
|---|---|---|---|---|---|---|
| 27 | Alimentación | `/alimentacion` | trabajo | P7 | captura | [x] |
| 28 | Su guía | `/alimentacion/guia` | trabajo (texto largo, opaco) | P7 | captura | [x] |
| 29 | Cada alimento | `/alimento/:id` | trabajo (pictogramas sin tocar) | P7 | captura | [x] |
| 30 | Buscar alimento | `app/food/FoodPicker.tsx` (`FoodSearchSheet`) | hoja | P7 | captura | [x] |
| 31 | Reacción a un alimento | `app/food/FoodReactionSheet.tsx` | hoja | P7 | captura | [x] |

## Papeles y guías
| # | Pantalla | Dónde | Tratamiento | Paquete | Revisión | Hecho |
|---|---|---|---|---|---|---|
| 32 | Papeles | `/papeles` | trabajo | P7 | captura | [x] |
| 33 | Ayudas | `/ayudas` | trabajo | P7 | captura | [x] |
| 34 | Cada ayuda | `/ayudas/:id` | trabajo | P7 | captura | [x] |
| 35 | Elegir contacto | `app/papers/ContactPicker.tsx` | hoja | P7 | captura | [x] |
| 36 | Documentos enlazados | `app/papers/LinkedDocuments.tsx` | hoja | P7 | captura | [x] |
| 37 | Cada guía (artículo) | `/guia/:id` | trabajo (texto largo, opaco) | P7 | completa | [x] |
| 38 | Fuentes de una guía | hoja de `app/guides/Article.tsx` | hoja | P7 | captura | [x] |

## Recuerdos
| # | Pantalla | Dónde | Tratamiento | Paquete | Revisión | Hecho |
|---|---|---|---|---|---|---|
| 39 | Su perfil | `/perfil` | foto | P7 | completa | [x] |
| 40 | Mes a mes | `/recuerdos/meses` | trabajo | P7 | captura | [x] |
| 41 | Cada mes | `/recuerdos/mes/:n` | trabajo | P7 | captura | [x] |
| 42 | Su primer mes | `/recuerdos/primer-mes` | trabajo | P7 | completa | [x] |
| 43 | Momentos | `/recuerdos/momentos` | trabajo | P7 | captura | [x] |
| 44 | Hitos | `/recuerdos/hitos` | trabajo | P7 | captura | [x] |
| 45 | Cartas | `/recuerdos/cartas` | trabajo (texto largo, Newsreader) | P7 | completa | [x] |
| 46 | Su voz | `/recuerdos/voz` | trabajo (Newsreader) | P7 | completa | [x] |
| 47 | Palabras | `/recuerdos/palabras` | trabajo | P7 | completa | [x] |
| 48 | Entrevistas | `/recuerdos/entrevistas` | trabajo | P7 | captura | [x] |
| 49 | Elegir foto | `/recuerdos/foto` | trabajo | P7 | captura | [x] |
| 50 | Cámara | `/recuerdos/camara` | noche | P7 | completa | [x] |
| 51 | Mirar juntas | `/recuerdos/juntas` | noche | P7 | completa | [x] |
| 52 | Álbumes | `/recuerdos/albumes` | papel (solo el marco) | P7 | captura | [x] |
| 53 | El álbum | `/recuerdos/album` | papel (solo el marco) | P7 | captura | [x] |
| 54 | Foto, Texto y Ajustes del álbum | `app/albums/sheets.tsx` | hoja | P7 | captura | [x] |
| 55 | Elegir fotos del álbum | `app/albums/PhotoPicker.tsx` | hoja | P7 | captura | [x] |
| 56 | Elegir día, mes o idea | `app/types/daily`, `monthly`, `milestone` | hoja | P7 | captura | [x] |

## Fotos y selectores comunes
| # | Pantalla | Dónde | Tratamiento | Paquete | Revisión | Hecho |
|---|---|---|---|---|---|---|
| 57 | Visor de fotos | `ui/PhotoViewer.tsx` | hoja (oscuro) | P5 | completa | [x] |
| 58 | Recortar foto | `ui/CropSheet.tsx` | hoja | P7 | captura | [x] |
| 59 | Recortar vídeo | `ui/VideoTrimSheet.tsx` | hoja | P7 | captura | [x] |
| 60 | Saltar a un día o un mes | `ui/JumpSheet.tsx` | hoja | P7 | captura | [x] |
| 61 | Elegir de una lista | `ui/picker.tsx` (`OptionSheet`) | hoja | P4 | completa | [x] |
| 62 | Nacimiento | `app/screens/BirthSheet.tsx` | hoja | P7 | captura | [x] |

## Ajustes
| # | Pantalla | Dónde | Tratamiento | Paquete | Revisión | Hecho |
|---|---|---|---|---|---|---|
| 63 | Ajustes | `/ajustes` | trabajo | P3 | completa | [x] |
| 64 | Avisos | `/avisos` | trabajo | P7 | captura | [x] |
| 65 | Archivo | `/ajustes/archivo` | trabajo | P7 | captura | [x] |
| 66 | Copia de seguridad | `/ajustes/copia` | trabajo | P7 | captura | [x] |
| 67 | Sincronizar | `/ajustes/sincronizar` | trabajo | P7 | captura | [x] |
| 68 | Este móvil | `/ajustes/movil` | trabajo | P7 | captura | [x] |
| 69 | Cuaderno de prueba | `/ajustes/prueba` | trabajo | P7 | captura | [x] |
| 70 | Almacenamiento | `/ajustes/almacenamiento` | trabajo | P7 | captura | [x] |

## Fuera de la app
| # | Pantalla | Dónde | Tratamiento | Paquete | Revisión | Hecho |
|---|---|---|---|---|---|---|
| 71 | Widget del sueño (`widget_sleep`, `_mini`, `_strip`, `_wide`) | `android/.../res/layout/` | fuera | P8 | medido y capturado en el móvil de pruebas | [x] |
| 72 | Notificaciones (avisos y sueño) | `SleepWidget.java`, avisos programados | fuera | P8 | captura de cada tipo | [x] |
| 73 | Icono de app (APK y web) | `mipmap-anydpi-v26/`, `public/` | fuera | P8 | seis formas, temático y 24 px | [x] |

## Asistente (encargo 005)
| # | Pantalla | Dónde | Tratamiento | Paquete | Revisión | Hecho |
|---|---|---|---|---|---|---|
| 74 | Tortuga | Hoy, Diario, Recuerdos, su pestaña, `/vacunas`, `/crecimiento`, `/sueno`, `/alimentacion` (`TurtlePerch`) | la de su pantalla | 005 P5 | completa (la burbuja, P5b) | [x] |
| 75 | Preguntar | `/asistente` (`ConversationScreen`, la tortuga en el campo y su viaje con `TurtleFlyer`; `__demo.chat(caso)`) | trabajo | 005 P6 | completa | [x] |
| 76 | Ajustes › Asistente | `/ajustes/asistente` (`AssistantScreen`; apagado, la tortuga como dibujo) | trabajo | 005 P7 | completa | [x] |
| 77 | Antes de activarlo | `/ajustes/asistente/aviso/:provider` (`AssistantNoticeScreen`) | trabajo, opaca | 005 P7 | completa | [x] |
| 78 | Dudas | `/dudas` (`DoubtsScreen`, la tortuga en su lista, sin burbuja) | trabajo | 005 P7 | completa | [x] |

## Apuntar y pediatra (encargo 006)
| # | Pantalla | Dónde | Tratamiento | Paquete | Revisión | Hecho |
|---|---|---|---|---|---|---|
| 79 | Apuntar | `/asistente` (`ConversationScreen` con la tarjeta A · Lista: `EntryProposalCard`, `ProposalRow`, `Checkbox`; `__demo.proposal(caso)`) | trabajo, la tarjeta opaca | 006 P3 | completa («Corregir», P4) | [x] |
| 80 | Para el pediatra | `/pediatra` (`PediatricianScreen`, A · Cuadro, con `?cita=`; la tortuga en el primer apartado, sin burbuja; `__demo.pediatrician({ state })`) | trabajo | 006 P6 | completa | [x] |
| 81 | Actualizaciones (solo Android) | `/ajustes/actualizaciones` (`UpdatesScreen`; `__demo.update(estado)`) | trabajo | 021 | completa | [x] |

## Sueño (encargo 029)
| # | Pantalla | Dónde | Tratamiento | Paquete | Revisión | Hecho |
|---|---|---|---|---|---|---|
| 82 | Sueño › Evolución | `/sueno?vista=evolucion` (`ChangePanel`) | noche | 029 | completa | [x] |
| 83 | Guía de sueño | `/sueno/guia` (`SleepGuideScreen`) | noche | 029 | completa | [x] |

## Varios hijos (encargo 017)
| # | Pantalla | Dónde | Tratamiento | Paquete | Revisión | Hecho |
|---|---|---|---|---|---|---|
| 84 | Añadir otro hijo | `/hijo-nuevo` (`AddChildScreen`) | trabajo | 017 | captura | [ ] |
