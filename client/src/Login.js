import * as React from 'react'
import { useState } from 'react'
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Container from '@mui/material/Container';
import Divider from '@mui/material/Divider';
import SignupForm from './SignupForm';
import LoginForm from './LoginForm';


function Login({ setUser, message, onClose }) {
    const [showLogin, setShowLogin] = useState(true);

    function handleClick () {
        setShowLogin(!showLogin)
    }
    
    return (
            <Container maxWidth="xs" sx={{background: '#F0BEC8', textAlign: "center", boxSizing: 'border-box'}}>
                <Button onClick={onClose} aria-label="Close"
                    sx={{position: 'absolute', top: 4, right: 4, minWidth: 44, fontSize: '28px', lineHeight: 1, color: '#1D6947'}}>×</Button>
                <Box
                    sx={{
                    marginTop: 4,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    }}
                >
                <Typography id="login-title" component="h2" variant="h4" sx={{fontWeight: 'bold', fontFamily: 'Cormorant SC', color: '#1D6947', mt: "10px", mb: "10px"}}>
                Welcome to Rachel Ate It!
                </Typography>
                <Typography sx={{fontWeight: 'bold', fontFamily: 'Cormorant SC', color: '#1D6947', fontSize: '20px'}}>{message}</Typography>
                {showLogin ? <LoginForm setUser={setUser}/> : <SignupForm setUser={setUser}/>}
            </Box>
            <Divider/>
            <Typography component="p" variant="h6" sx={{ fontFamily: 'Alex Brush', color: '#1D6947', fontSize: '30px', mt: 4}}> 
            {showLogin ? "Don't have an account?": "Already have an account?"} 
            </Typography>
            <Button  variant="contained" onClick={handleClick} 
                sx={[
                    {
                        '&:hover': {
                            backgroundColor: '#1D6947'
                        },
                    },
                    { backgroundColor: '#DD798C', fontWeight: 'bold', fontFamily: 'Cormorant SC', mt: 2, mb: 4 }]}>
                {showLogin ? "Sign Up" : "Log In"} 
            </Button>
            </Container>
    );
}

export default Login;