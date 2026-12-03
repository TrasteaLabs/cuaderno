import { createContext, useContext } from 'react'

export const CaptureContext = createContext<{ open: () => void }>({ open: () => undefined })

export const useCapture = () => useContext(CaptureContext)
