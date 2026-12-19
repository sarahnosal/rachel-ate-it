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
// How far a finger moves, in px, before it counts as swiping or scrolling
const SWIPE_MIN_PX = 6
// How long a finger rests in an edge zone before it glides, like hovering with a mouse
const HOLD_MS = 300
// Tolerance for treating a fractional index as a whole slide
const EPSILON = 1e-6

// -1..1 for an x position over the carousel: the sign is the direction, the size grows
// the closer it is to the outer edge, and it's 0 between the edge zones.
function edgeSpeed(element, clientX) {
    const rect = element.getBoundingClientRect()
    const edge = Math.max(rect.width * HOVER_EDGE_FRACTION, HOVER_EDGE_MIN_PX)
    const x = clientX - rect.left
    let speed = 0
    if (x < edge) speed = -(edge - x) / edge
    else if (x > rect.width - edge) speed = (x - (rect.width - edge)) / edge
    // Never crawl: even the inner rim of a zone moves at HOVER_MIN_SPEED_RATIO of full speed
    if (speed !== 0) speed = Math.sign(speed) * (HOVER_MIN_SPEED_RATIO + (1 - HOVER_MIN_SPEED_RATIO) * Math.min(Math.abs(speed), 1))
    return speed
}

function Carousel({items, basePath, show, infiniteLoop}) {
    const [currentIndex, setCurrentIndex] = useState(infiniteLoop && items.length > show ? show : 0)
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
    const wrapperRef = useRef(null)

    useEffect(() => {
        setLength(items.length)
        setIsRepeating(infiniteLoop && items.length > show)
    }, [items, infiniteLoop, show])

    const handleTouchStart = (e) => {
        const { clientX, clientY } = e.touches[0]
        setTouchPosition({ x: clientX, y: clientY })
    }

    const handleTouchMove = (e) => {
        const touchDown = touchPosition
    
        if(touchDown === null) {
            return
        }
    
        const diff = touchDown.x - e.touches[0].clientX
        const verticalDiff = touchDown.y - e.touches[0].clientY
        if (Math.max(Math.abs(diff), Math.abs(verticalDiff)) < SWIPE_MIN_PX) return

        // Mostly up or down is scrolling the page, even if the thumb drifts sideways
        if (Math.abs(diff) > Math.abs(verticalDiff)) {
            swipedRef.current = true
            if (diff > 0) next()
            else prev()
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

    // Auto-scroll from hovering, or holding a finger, in an edge zone (see edgeSpeed).
    // The speed is kept in a ref so moves don't restart the animation loop.

    // Mouse only: a tap has no "leave", so on phones it would glide forever.
    const handlePointerMove = (e) => {
        if (e.pointerType !== 'mouse') return
        const speed = edgeSpeed(e.currentTarget, e.clientX)
        speedRef.current = speed
        setHovering(speed !== 0)
    }

    const handleMouseLeave = () => {
        speedRef.current = 0
        pressedRef.current = false
        setHovering(false)
    }

    // Press and hold. These are native listeners because React's touchmove is passive,
    // so it couldn't stop the page from scrolling under the finger.
    useEffect(() => {
        const wrapper = wrapperRef.current
        let press = null // { x, y, timer, holding } while a finger is down in an edge zone

        const glide = (speed) => {
            speedRef.current = speed
            setHovering(speed !== 0)
        }
        const release = () => {
            if (!press) return
            clearTimeout(press.timer)
            if (press.holding) glide(0)
            press = null
        }
        const onStart = (e) => {
            release()
            if (e.touches.length !== 1) return // pinching
            const { clientX, clientY } = e.touches[0]
            const speed = edgeSpeed(wrapper, clientX)
            if (speed === 0) return
            const timer = setTimeout(() => {
                press.holding = true
                setTouchPosition(null) // it's no longer a possible swipe
                glide(speed)
            }, HOLD_MS)
            press = { x: clientX, y: clientY, timer, holding: false }
        }
        const onMove = (e) => {
            if (!press) return
            const { clientX, clientY } = e.touches[0]
            if (press.holding) {
                if (e.cancelable) e.preventDefault()
                glide(edgeSpeed(wrapper, clientX))
            } else if (Math.max(Math.abs(clientX - press.x), Math.abs(clientY - press.y)) >= SWIPE_MIN_PX) {
                release() // swiping or scrolling
            }
        }
        const onEnd = (e) => {
            // Letting go isn't a tap, so don't open the photo or press the arrow
            if (press?.holding && e.cancelable) e.preventDefault()
            release()
        }
        // Android's long-press menu. Right-click still works.
        const onContextMenu = (e) => {
            if (press) e.preventDefault()
        }

        wrapper.addEventListener('touchstart', onStart, { passive: true })
        wrapper.addEventListener('touchmove', onMove, { passive: false })
        wrapper.addEventListener('touchend', onEnd)
        wrapper.addEventListener('touchcancel', release)
        wrapper.addEventListener('contextmenu', onContextMenu)
        return () => {
            clearTimeout(press?.timer)
            wrapper.removeEventListener('touchstart', onStart)
            wrapper.removeEventListener('touchmove', onMove)
            wrapper.removeEventListener('touchend', onEnd)
            wrapper.removeEventListener('touchcancel', release)
            wrapper.removeEventListener('contextmenu', onContextMenu)
        }
    }, [])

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
            <div className="carousel-wrapper" ref={wrapperRef} onPointerMove={handlePointerMove} onMouseLeave={handleMouseLeave} onPointerDown={handlePointerDown} onPointerUp={handlePointerUp}>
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