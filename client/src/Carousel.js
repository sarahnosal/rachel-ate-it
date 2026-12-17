import React, { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'

// Width of each hover zone, as a fraction of the carousel width (with a minimum in px)
const HOVER_EDGE_FRACTION = 0.15
const HOVER_EDGE_MIN_PX = 80
// Glide speed at the very edge, in slides per second
const HOVER_MAX_SPEED = 0.75
// Slowest glide (at the inner rim of a zone), as a fraction of HOVER_MAX_SPEED
const HOVER_MIN_SPEED_RATIO = 0.35
// How long an arrow, swipe or focus step takes, in seconds
const STEP_SECONDS = 0.25
// Tolerance for treating a fractional index as a whole slide
const EPSILON = 1e-6

function Carousel({items, basePath, show, infiniteLoop}) {
    const [currentIndex, setCurrentIndex] = useState(infiniteLoop ? show : 0)
    const [length, setLength] = useState(items.length)

    const [touchPosition, setTouchPosition] = useState(null)

    const [isRepeating, setIsRepeating] = useState(infiniteLoop && items.length > show)
    const [stepping, setStepping] = useState(false)
    // What's left of the current step, in slides and seconds
    const stepRef = useRef({ distance: 0, time: 0 })
    const speedRef = useRef(0)
    const [hovering, setHovering] = useState(false)
    const pressedRef = useRef(false)
    const swipedRef = useRef(false)

    useEffect(() => {
        setLength(items.length)
        setIsRepeating(infiniteLoop && items.length > show)
    }, [items, infiniteLoop, show])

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
    
        if (Math.abs(diff) > 5) swipedRef.current = true

        if (diff > 5) {
            next()
        }
    
        if (diff < -5) {
            prev()
        }
    
        setTouchPosition(null)
    }

    useEffect(() => {
        setLength(items.length)
    }, [items])

    const slideTo = (position) => {
        stepRef.current = { distance: position - currentIndex, time: STEP_SECONDS }
        setStepping(true)
    }

    // currentIndex can be fractional after a hover glide, so arrows/swipes snap
    // to the next whole slide in the chosen direction. Repeated presses add up.
    const next = () => {
        const destination = currentIndex + stepRef.current.distance
        if (isRepeating || destination < (length - show)) {
            slideTo(Math.floor(destination + EPSILON) + 1)
        }
    }

    const prev = () => {
        const destination = currentIndex + stepRef.current.distance
        if (isRepeating || destination > 0) {
            slideTo(Math.ceil(destination - EPSILON) - 1)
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
        pressedRef.current = false
        setHovering(false)
    }

    // All movement happens here, a fraction of a slide per animation frame. CSS
    // transitions can't be used: they would animate the wrap as a rewind.
    // A layout effect, so the frame is cancelled as soon as the carousel unmounts.
    useLayoutEffect(() => {
        if (!hovering && !stepping) return
        let frame
        let last = performance.now()
        const tick = (now) => {
            const dt = Math.max(0, Math.min((now - last) / 1000, 0.05)) // cap after tab switches
            last = now
            // Hold still during a press, or the click would miss the moving picture
            if (!pressedRef.current) {
                let delta = speedRef.current * HOVER_MAX_SPEED * dt
                const step = stepRef.current
                if (step.time > 0) {
                    const moved = step.distance * Math.min(dt / step.time, 1)
                    delta += moved
                    step.distance -= moved
                    step.time -= dt
                    if (step.time <= 0) {
                        step.distance = 0
                        setStepping(false)
                    }
                }
                if (delta !== 0) {
                    setCurrentIndex(pos => {
                        const p = pos + delta
                        // Real slides start at `show`; the clones on either side make
                        // pos and pos ± length look identical, so wrap silently. EPSILON keeps
                        // a rounding error at `show` from landing on the far clone instead.
                        if (isRepeating) return (((p - show + EPSILON) % length) + length) % length + show - EPSILON
                        return Math.min(Math.max(p, 0), Math.max(length - show, 0))
                    })
                }
            }
            frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(frame)
    }, [hovering, stepping, isRepeating, length, show])

    const handlePointerDown = (e) => {
        swipedRef.current = false
        pressedRef.current = e.pointerType === 'mouse' && e.button === 0
    }

    const handlePointerUp = () => {
        pressedRef.current = false
    }

    // A short swipe can still end in a click, which shouldn't open the item
    const handleClickCapture = (e) => {
        if (swipedRef.current) e.preventDefault()
        swipedRef.current = false
    }

    // Runs after the Link has navigated, so this scrolls the item page, not the home page.
    // Without it the new page stays scrolled and the sticky header covers its title.
    const handleClick = () => {
        if (window.location.pathname.startsWith(`${basePath}/`)) window.scrollTo(0, 0)
    }

    // Tabbing can reach slides that are out of view, so slide those into view
    const handleFocus = (index) => {
        const position = isRepeating ? index + show : index
        const destination = currentIndex + stepRef.current.distance
        if (position <= destination - 1 + EPSILON || position >= destination + show - EPSILON) {
            slideTo(Math.min(position, length + (isRepeating ? show : 0) - show))
        }
    }

    // The browser scrolls to focused links, which would offset the translateX positioning
    const handleScroll = (e) => {
        e.currentTarget.scrollLeft = 0
    }

    // Pass an index for real slides. The looping clones have none and are skipped when tabbing.
    const renderSlide = (item, key, index) => {
        const isClone = index === undefined
        return (
            <Link
                key={key}
                to={`${basePath}/${item.id}`}
                className='carousel-slide'
                tabIndex={isClone ? -1 : undefined}
                onFocus={isClone ? undefined : () => handleFocus(index)}
                draggable={false}>
                <img src={item.image} alt={item.name} draggable={false}/>
            </Link>
        )
    }

    const renderExtraPrev = () => {
        let output = []
        for (let index = 0; index < show; index++) {
            output.push(items[length - 1 - index])
        }
        output.reverse()
        return output.map((out) => renderSlide(out, `prev-${out.id}`))
    }

    const renderExtraNext = () => {
        let output = []
        for ( let index = 0; index < show; index++) {
            output.push(items[index])
        }
        return output.map((out) => renderSlide(out, `next-${out.id}`))
    }

    return (
        <div className="carousel-container">
            <div className="carousel-wrapper" onMouseMove={handleMouseMove} onMouseLeave={handleMouseLeave} onPointerDown={handlePointerDown} onPointerUp={handlePointerUp}>
                {
                (isRepeating || currentIndex > 0) &&
                <button onClick={prev} className="left-arrow">
                    &lt;
                </button>
                }
                <div className="carousel-content-wrapper" onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onClickCapture={handleClickCapture} onClick={handleClick} onScroll={handleScroll}>
                    <div 
                        className={`carousel-content show-${show}`}
                        style={{ transform: `translateX(-${currentIndex * (100 / show)}%)` }}>
                        {
                            (length > show && isRepeating) &&
                            renderExtraPrev()
                        }
                        {items.map((item, index) => renderSlide(item, item.id, index))}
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