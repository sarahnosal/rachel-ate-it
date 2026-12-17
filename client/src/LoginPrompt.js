import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import Dialog from '@mui/material/Dialog'
import Login from './Login'

const LoginPromptContext = createContext(null)

// requireLogin(message, afterLogin) shows the login popup. afterLogin gets the user who
// logged in, so it can finish what they clicked. Closing the popup forgets it.
export function useRequireLogin() {
    return useContext(LoginPromptContext)
}

export function LoginPromptProvider({ setUser, children }) {
    const [prompt, setPrompt] = useState(null)
    const { pathname } = useLocation()

    const requireLogin = useCallback((message, afterLogin) => setPrompt({ message, afterLogin }), [])

    // The Back button leaves behind whatever they were logging in to do.
    useEffect(() => setPrompt(null), [pathname])

    function handleLogin(user) {
        setPrompt(null)
        // Before setUser, which can unmount whatever asked (e.g. Reply, on your own post).
        if (prompt.afterLogin) prompt.afterLogin(user)
        setUser(user)
    }

    return (
        <LoginPromptContext.Provider value={requireLogin}>
            {children}
            {prompt && (
                <Dialog open fullWidth maxWidth='xs' onClose={() => setPrompt(null)}
                    aria-labelledby='login-title' PaperProps={{ sx: { background: '#F0BEC8' } }}>
                    <Login setUser={handleLogin} message={prompt.message} onClose={() => setPrompt(null)} />
                </Dialog>
            )}
        </LoginPromptContext.Provider>
    )
}
