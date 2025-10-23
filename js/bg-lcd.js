const canvas = document.createElement('canvas')
const context = canvas.getContext("2d")
document.body.append(canvas)

canvas.style.display = 'block'
canvas.style.position = 'absolute'
canvas.style.top = '0'
canvas.style.left = '0'
canvas.style.width = '100vw'
canvas.style.height = '100vh'
canvas.style.backgroundColor = '#1c242b'

////////////////////////////////////

const COLOR = 0x00fe90
const MIN_SIZE = 2
const MAX_SIZE = 16
const MIN_ALPHA = 0.25
const MAX_ALPHA = 1.0
const ALPHA_STEPS = 1000
const ALPHA_MIN_SPEED = 0.0003
const ALPHA_MAX_SPEED = 0.0006

const EMPTY_CHANCE = 0.5
const SIZE_DISTRIBUTION = 4.0 // чем больше, тем чаще маленькие размеры

const CEIL_SIZE = MAX_SIZE + 6

const bgColor = [28, 36, 43]
const fgColor = [0, 254, 144]

const ALPHA_RANGE = MAX_ALPHA - MIN_ALPHA
const ALPHA_STEP = ALPHA_RANGE / (ALPHA_STEPS - 1)
const INV_ALPHA_STEP = 1 / ALPHA_STEP

const colorPalette = new Array(ALPHA_STEPS)

for (let i = 0; i < ALPHA_STEPS; i++) {
    const alpha = MIN_ALPHA + i * ALPHA_STEP
    const invAlpha = 1 - alpha
    
    const r = Math.round(bgColor[0] * invAlpha + fgColor[0] * alpha)
    const g = Math.round(bgColor[1] * invAlpha + fgColor[1] * alpha)
    const b = Math.round(bgColor[2] * invAlpha + fgColor[2] * alpha)
    
    colorPalette[i] = `rgb(${r},${g},${b})`
}

function getColorByAlpha(alpha) {
    const normalizedAlpha = Math.max(MIN_ALPHA, Math.min(MAX_ALPHA, alpha))
    const index = Math.round((normalizedAlpha - MIN_ALPHA) * INV_ALPHA_STEP)
    return colorPalette[index]
}

// Оптимизация для группировки по цвету
const colorBuckets = new Array(ALPHA_STEPS)

function initColorBuckets() {
    for (let i = 0; i < ALPHA_STEPS; i++) {
        colorBuckets[i] = []
    }
}

function getRandom(min, max) {
    return min + Math.random() * (max - min)
}

class Square {
    constructor(x, y) {
        const random = Math.random() ** SIZE_DISTRIBUTION
        this.size = MIN_SIZE + random * (MAX_SIZE - MIN_SIZE)
        this.x = x - this.size * 0.5
        this.y = y - this.size * 0.5
        this.alpha = MIN_ALPHA + Math.random() * (MAX_ALPHA - MIN_ALPHA)
        this.alphaSpeed = getRandom(ALPHA_MIN_SPEED, ALPHA_MAX_SPEED)
        this.alphaSpeed *= Math.random() > 0.5 ? 1 : -1 
        
        // Инициализация индекса цвета
        this.colorIndex = Math.round((this.alpha - MIN_ALPHA) * INV_ALPHA_STEP)
        this.colorIndex = Math.max(0, Math.min(ALPHA_STEPS - 1, this.colorIndex))
    }
    
    update(deltaTime) {
        // Сохраняем старую альфу для проверки изменений
        const oldAlpha = this.alpha
        this.alpha += this.alphaSpeed * deltaTime
        
        if (this.alpha <= MIN_ALPHA) {
            this.alpha = MIN_ALPHA
            this.alphaSpeed = Math.abs(this.alphaSpeed)
        } else if (this.alpha >= MAX_ALPHA) {
            this.alpha = MAX_ALPHA
            this.alphaSpeed = -Math.abs(this.alphaSpeed)
        }
        
        // Обновляем цвет если альфа изменилась
        if (this.alpha !== oldAlpha) {
            const newColorIndex = Math.round((this.alpha - MIN_ALPHA) * INV_ALPHA_STEP)
            const clampedIndex = Math.max(0, Math.min(ALPHA_STEPS - 1, newColorIndex))
            
            if (clampedIndex !== this.colorIndex) {
                // Удаляем из старого бакета
                const oldBucket = colorBuckets[this.colorIndex]
                const index = oldBucket.indexOf(this)
                if (index > -1) oldBucket.splice(index, 1)
                
                // Добавляем в новый
                this.colorIndex = clampedIndex
                colorBuckets[this.colorIndex].push(this)
            }
        }
    }
}

let squares = []
let lastTime = 0
let animationId = null
let isAnimating = false

function createSquares() {
    squares = []
    initColorBuckets()
    
    // Создаем сетку с шагом CEIL_SIZE
    const cols = Math.ceil(canvas.width / CEIL_SIZE)
    const rows = Math.ceil(canvas.height / CEIL_SIZE)
    const start = CEIL_SIZE * 0.5
    
    for (let row = 0; row < rows; row++) {
        const y = start + row * CEIL_SIZE
        for (let col = 0; col < cols; col++) {
            if (Math.random() < EMPTY_CHANCE) continue

            const x = start + col * CEIL_SIZE
            
            const square = new Square(x, y)
            squares.push(square)
            colorBuckets[square.colorIndex].push(square)
        }
    }
}

function drawSquares() {
    context.clearRect(0, 0, canvas.width, canvas.height)
    
    // Оптимизированная отрисовка по цветам
    for (let i = 0; i < ALPHA_STEPS; i++) {
        const bucket = colorBuckets[i]
        const bucketLength = bucket.length
        
        if (bucketLength === 0) continue
        
        context.fillStyle = colorPalette[i]
        
        for (let j = 0; j < bucketLength; j++) {
            const square = bucket[j]
            context.fillRect(square.x, square.y, square.size, square.size)
        }
    }
}

function animate(currentTime) {
    const deltaTime = currentTime - lastTime
    lastTime = currentTime
    
    for (let i = 0; i < squares.length; i++) {
        squares[i].update(deltaTime)
    }
    
    drawSquares()
    
    if (isAnimating) {
        animationId = requestAnimationFrame(animate)
    }
}

function startAnimation() {
    if (!isAnimating) {
        isAnimating = true
        lastTime = performance.now()
        animationId = requestAnimationFrame(animate)
    }
}

function stopAnimation() {
    isAnimating = false
    if (animationId) {
        cancelAnimationFrame(animationId)
        animationId = null
    }
}

function resizeCanvas() {
    canvas.width = window.innerWidth
    canvas.height = window.innerHeight
    
    stopAnimation()
    createSquares()
    startAnimation()
}

window.addEventListener('focus', startAnimation)
window.addEventListener('blur', stopAnimation)

resizeCanvas()
window.addEventListener('resize', resizeCanvas)
