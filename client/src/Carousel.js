import React, { useState, useEffect, useRef } from 'react'

// Width of each hover zone, as a fraction of the carousel width (with a minimum in px)
const HOVER_EDGE_FRACTION = 0.15
const HOVER_EDGE_MIN_PX = 80
// Glide speed at the very edge, in slides per second
const HOVER_MAX_SPEED = 0.75
// Slowest glide (at the inner rim of a zone), as a fraction of HOVER_MAX_SPEED
const HOVER_MIN_SPEED_RATIO = 0.35
// Tolerance for treating a fractional index as a whole slide
const EPSILON = 1e-6

function Carousel({images, show, infiniteLoop}) {
    const [currentIndex, setCurrentIndex] = useState(infiniteLoop ? show : 0)
    const [length, setLength] = useState(images.length)

    const [touchPosition, setTouchPosition] = useState(null)

    const [isRepeating, setIsRepeating] = useState(infiniteLoop && images.length > show)
    const [transitionEnabled, setTransitionEnabled] = useState(true)
    const speedRef = useRef(0)
    const [hovering, setHovering] = useState(false)

    useEffect(() => {
        setLength(images.length)
        setIsRepeating(infiniteLoop && images.length > show)
    }, [images, infiniteLoop, show])

    useEffect(() => {
        if (isRepeating && !hovering) {
            if (currentIndex === show || currentIndex === length) {
                setTransitionEnabled(true)
            }
        }
    }, [currentIndex, isRepeating, show, length, hovering])


    const handleTouchStart = (e) => {
        const touchDown = e.touches[0].clientX
        setTouchPosition(touchDown)
    }

    const handleTouchMove = (e) => {
        const touchDown = touchPosition
    
        if(touchDown === null) {
            return
        }
    
        const currentTouch = e.touches[0].clientX
        const diff = touchDown - currentTouch
    
        if (diff > 5) {
            next()
        }
    
        if (diff < -5) {
            prev()
        }
    
        setTouchPosition(null)
    }

    useEffect(() => {
        setLength(images.length)
    }, [images])

    // currentIndex can be fractional after a hover glide, so arrows/swipes snap
    // to the next whole slide in the chosen direction.
    const next = () => {
        if (isRepeating || currentIndex < (length - show)) {
            setTransitionEnabled(true)
            setCurrentIndex(prevState => Math.floor(prevState + EPSILON) + 1)
        }
    }
    
    const prev = () => {
        if (isRepeating || currentIndex > 0) {
            setTransitionEnabled(true)
            setCurrentIndex(prevState => Math.ceil(prevState - EPSILON) - 1)
        }
    }

    // Hover auto-scroll. speedRef is -1..1: the sign is the direction, the size
    // grows the closer the cursor gets to the outer edge. Kept in a ref so mouse
    // moves don't restart the animation loop.

    const handleMouseMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const edge = Math.max(rect.width * HOVER_EDGE_FRACTION, HOVER_EDGE_MIN_PX)
        const x = e.clientX - rect.left
        let speed = 0
        if (x < edge) speed = -(edge - x) / edge
        else if (x > rect.width - edge) speed = (x - (rect.width - edge)) / edge
        // Never crawl: even the inner rim of a zone moves at HOVER_MIN_SPEED_RATIO of full speed
        if (speed !== 0) speed = Math.sign(speed) * (HOVER_MIN_SPEED_RATIO + (1 - HOVER_MIN_SPEED_RATIO) * Math.min(Math.abs(speed), 1))
        speedRef.current = speed
        setHovering(speed !== 0)
    }

    const handleMouseLeave = () => {
        speedRef.current = 0
        setHovering(false)
    }

    // While the cursor is in a zone, move a fraction of a slide every animation
    // frame with CSS transitions off, so the strip glides instead of stepping.
    useEffect(() => {
        if (!hovering) return
        setTransitionEnabled(false)
        let frame
        let last = performance.now()
        const tick = (now) => {
            const dt = Math.min((now - last) / 1000, 0.05) // cap after tab switches
            last = now
            const delta = speedRef.current * HOVER_MAX_SPEED * dt
            if (delta !== 0) {
                setCurrentIndex(pos => {
                    let p = pos + delta
                    if (isRepeating) {
                        // Real slides start at `show`; the clones on either side make
                        // pos and pos ± length look identical, so wrap silently.
                        if (p < show) p += length
                        else if (p >= length + show) p -= length
                    } else {
                        p = Math.min(Math.max(p, 0), Math.max(length - show, 0))
                    }
                    return p
                })
            }
            frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(frame)
    }, [hovering, isRepeating, length, show])

    const handleTransitionEnd = () => {
        if (isRepeating) {
            if (currentIndex <= 0) {
                setTransitionEnabled(false)
                setCurrentIndex(currentIndex + length)
            } else if (currentIndex >= length + show) {
                setTransitionEnabled(false)
                setCurrentIndex(currentIndex - length)
            }
        }
    }

    const renderExtraPrev = () => {
        let output = []
        for (let index = 0; index < show; index++) {
            output.push(images[length - 1 - index])
        }
        output.reverse()
        return output.map((out) => <img src={out} alt={out} key={out.id}/>)
    }

    const renderExtraNext = () => {
        let output = []
        for ( let index = 0; index < show; index++) {
            output.push(images[index])
        }
        return output.map((out) => <img src={out} alt={out} key={out.id}/>)
    }

    return (
        <div className="carousel-container">
            <div className="carousel-wrapper" onMouseMove={handleMouseMove} onMouseLeave={handleMouseLeave}>
                {
                (isRepeating || currentIndex > 0) &&
                <button onClick={prev} className="left-arrow">
                    &lt;
                </button>
                }
                <div className="carousel-content-wrapper" onTouchStart={handleTouchStart} onTouchMove={handleTouchMove}>
                    <div 
                        className={`carousel-content show-${show}`}
                        style={{ padding: 8, transform: `translateX(-${currentIndex * (100 / show)}%)`, transition: !transitionEnabled ? 'none' : undefined }}
                        onTransitionEnd={() => handleTransitionEnd()}>
                        {
                            (length > show && isRepeating) &&
                            renderExtraPrev()
                        }
                        {images.map((image) => <img style={{paddingLeft: 8}} src={image} alt='test' key={image.id}/>)}
                        {
                            (length > show && isRepeating) &&
                            renderExtraNext()
                        }
                    </div>
                </div>
                {
                (isRepeating || currentIndex < (length - show)) &&
                <button onClick={next} className="right-arrow">
                    &gt;
                </button>
                }
            </div>
        </div>
    )
}
export default Carousel