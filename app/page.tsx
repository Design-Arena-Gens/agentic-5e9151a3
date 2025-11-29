'use client'

import { useState, useEffect, useRef } from 'react'

interface Position {
  x: number
  y: number
}

interface Entity {
  id: string
  position: Position
  velocity: Position
  health: number
  maxHealth: number
  target?: string
  lastShot: number
  state: 'idle' | 'moving' | 'attacking' | 'covering' | 'flanking'
  abilityReady: boolean
  lastAbility: number
}

interface Projectile {
  id: string
  position: Position
  velocity: Position
  damage: number
  ownerId: string
}

interface FloatingText {
  id: string
  position: Position
  text: string
  timestamp: number
}

type MovementSpeed = 'Standard' | 'Fast' | 'Very Fast'

const SPEED_MULTIPLIERS = {
  'Standard': 1,
  'Fast': 1.5,
  'Very Fast': 2.2
}

export default function Home() {
  const [damageMultiplier, setDamageMultiplier] = useState(1)
  const [movementSpeed, setMovementSpeed] = useState<MovementSpeed>('Standard')
  const [isRunning, setIsRunning] = useState(false)
  const [player, setPlayer] = useState<Entity>({
    id: 'player',
    position: { x: 50, y: 250 },
    velocity: { x: 0, y: 0 },
    health: 100,
    maxHealth: 100,
    lastShot: 0,
    state: 'idle',
    abilityReady: true,
    lastAbility: 0
  })
  const [bots, setBots] = useState<Entity[]>([])
  const [enemies, setEnemies] = useState<Entity[]>([])
  const [projectiles, setProjectiles] = useState<Projectile[]>([])
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([])
  const [stats, setStats] = useState({
    enemiesDefeated: 0,
    damageDealt: 0,
    botKills: 0,
    waveNumber: 1
  })

  const battlefieldRef = useRef<HTMLDivElement>(null)
  const animationFrameRef = useRef<number>()

  useEffect(() => {
    if (isRunning) {
      const gameLoop = () => {
        updateGame()
        animationFrameRef.current = requestAnimationFrame(gameLoop)
      }
      gameLoop()
    }
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [isRunning, player, bots, enemies, projectiles, damageMultiplier, movementSpeed])

  const initializeGame = () => {
    const initialBots: Entity[] = Array.from({ length: 3 }, (_, i) => ({
      id: `bot-${i}`,
      position: { x: 100 + i * 50, y: 200 + (i % 2) * 100 },
      velocity: { x: 0, y: 0 },
      health: 80,
      maxHealth: 80,
      lastShot: 0,
      state: 'idle',
      abilityReady: true,
      lastAbility: 0
    }))

    setBots(initialBots)
    setEnemies([])
    setProjectiles([])
    setFloatingTexts([])
    setStats({
      enemiesDefeated: 0,
      damageDealt: 0,
      botKills: 0,
      waveNumber: 1
    })
    setIsRunning(true)
    spawnEnemyWave(1)
  }

  const spawnEnemyWave = (wave: number) => {
    const enemyCount = 3 + wave * 2
    const newEnemies: Entity[] = Array.from({ length: enemyCount }, (_, i) => ({
      id: `enemy-${Date.now()}-${i}`,
      position: { x: 700 + Math.random() * 200, y: 50 + i * (400 / enemyCount) },
      velocity: { x: 0, y: 0 },
      health: 60 + wave * 10,
      maxHealth: 60 + wave * 10,
      lastShot: 0,
      state: 'idle',
      abilityReady: true,
      lastAbility: 0
    }))

    setEnemies(prev => [...prev, ...newEnemies])
  }

  const distance = (a: Position, b: Position): number => {
    return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2))
  }

  const normalize = (v: Position): Position => {
    const len = Math.sqrt(v.x * v.x + v.y * v.y)
    return len > 0 ? { x: v.x / len, y: v.y / len } : { x: 0, y: 0 }
  }

  const findCoverPosition = (entity: Entity, threat: Position): Position => {
    const angle = Math.atan2(threat.y - entity.position.y, threat.x - entity.position.x)
    const coverAngle = angle + Math.PI
    return {
      x: entity.position.x + Math.cos(coverAngle) * 100,
      y: entity.position.y + Math.sin(coverAngle) * 100
    }
  }

  const findFlankPosition = (entity: Entity, target: Position): Position => {
    const angle = Math.atan2(target.y - entity.position.y, target.x - entity.position.x)
    const flankAngle = angle + (Math.random() > 0.5 ? Math.PI / 2 : -Math.PI / 2)
    return {
      x: target.x + Math.cos(flankAngle) * 150,
      y: target.y + Math.sin(flankAngle) * 150
    }
  }

  const updateBotAI = (bot: Entity, allBots: Entity[], allEnemies: Entity[], currentTime: number): Entity => {
    if (bot.health <= 0) return bot

    const baseSpeed = 2 * SPEED_MULTIPLIERS[movementSpeed]

    // Find nearest enemy
    let nearestEnemy: Entity | undefined = undefined
    let minDist = Infinity

    allEnemies.forEach(enemy => {
      if (enemy.health > 0) {
        const dist = distance(bot.position, enemy.position)
        if (dist < minDist) {
          minDist = dist
          nearestEnemy = enemy
        }
      }
    })

    let newState = bot.state
    let newVelocity = { x: 0, y: 0 }
    let newTarget = bot.target

    if (nearestEnemy) {
      newTarget = nearestEnemy.id

      // AI Decision Making
      if (bot.health < bot.maxHealth * 0.3) {
        // Low health - seek cover
        newState = 'covering'
        const coverPos = findCoverPosition(bot, nearestEnemy.position)
        const direction = normalize({
          x: coverPos.x - bot.position.x,
          y: coverPos.y - bot.position.y
        })
        newVelocity = { x: direction.x * baseSpeed, y: direction.y * baseSpeed }
      } else if (minDist > 200 && minDist < 300) {
        // Optimal range - attack
        newState = 'attacking'
        newVelocity = { x: 0, y: 0 }
      } else if (minDist > 300) {
        // Too far - advance
        newState = 'moving'
        const direction = normalize({
          x: nearestEnemy.position.x - bot.position.x,
          y: nearestEnemy.position.y - bot.position.y
        })
        newVelocity = { x: direction.x * baseSpeed, y: direction.y * baseSpeed }
      } else if (minDist < 150) {
        // Too close - flank
        newState = 'flanking'
        const flankPos = findFlankPosition(bot, nearestEnemy.position)
        const direction = normalize({
          x: flankPos.x - bot.position.x,
          y: flankPos.y - bot.position.y
        })
        newVelocity = { x: direction.x * baseSpeed * 1.2, y: direction.y * baseSpeed * 1.2 }
      }

      // Shoot if in range and cooldown ready
      if (minDist < 350 && currentTime - bot.lastShot > 800) {
        createProjectile(bot, nearestEnemy.position)
        bot.lastShot = currentTime
      }

      // Use ability strategically
      if (bot.abilityReady && currentTime - bot.lastAbility > 5000 && minDist < 300) {
        // Rapid fire ability
        for (let i = 0; i < 3; i++) {
          setTimeout(() => createProjectile(bot, nearestEnemy.position), i * 100)
        }
        bot.abilityReady = false
        bot.lastAbility = currentTime
        setTimeout(() => {
          setBots(prev => prev.map(b =>
            b.id === bot.id ? { ...b, abilityReady: true } : b
          ))
        }, 5000)
      }
    }

    // Boundary checking
    const newX = Math.max(20, Math.min(900, bot.position.x + newVelocity.x))
    const newY = Math.max(20, Math.min(480, bot.position.y + newVelocity.y))

    return {
      ...bot,
      position: { x: newX, y: newY },
      velocity: newVelocity,
      state: newState,
      target: newTarget
    }
  }

  const updateEnemyAI = (enemy: Entity, allBots: Entity[], playerEntity: Entity, currentTime: number): Entity => {
    if (enemy.health <= 0) return enemy

    const baseSpeed = 1.5

    // Target priority: player > nearest bot
    const targets = [playerEntity, ...allBots].filter(t => t.health > 0)
    let nearestTarget: Entity | undefined = undefined
    let minDist = Infinity

    targets.forEach(target => {
      const dist = distance(enemy.position, target.position)
      if (dist < minDist) {
        minDist = dist
        nearestTarget = target
      }
    })

    let newVelocity = { x: 0, y: 0 }
    let newState = enemy.state

    if (nearestTarget) {
      if (minDist > 250) {
        // Advance
        newState = 'moving'
        const direction = normalize({
          x: nearestTarget.position.x - enemy.position.x,
          y: nearestTarget.position.y - enemy.position.y
        })
        newVelocity = { x: direction.x * baseSpeed, y: direction.y * baseSpeed }
      } else {
        // Attack
        newState = 'attacking'
      }

      // Shoot
      if (minDist < 400 && currentTime - enemy.lastShot > 1200) {
        createProjectile(enemy, nearestTarget.position)
        enemy.lastShot = currentTime
      }
    }

    const newX = Math.max(20, Math.min(900, enemy.position.x + newVelocity.x))
    const newY = Math.max(20, Math.min(480, enemy.position.y + newVelocity.y))

    return {
      ...enemy,
      position: { x: newX, y: newY },
      velocity: newVelocity,
      state: newState
    }
  }

  const createProjectile = (shooter: Entity, targetPos: Position) => {
    const direction = normalize({
      x: targetPos.x - shooter.position.x,
      y: targetPos.y - shooter.position.y
    })

    const baseDamage = shooter.id.startsWith('bot') ? 15 : (shooter.id === 'player' ? 20 : 12)
    const finalDamage = shooter.id.startsWith('bot') ? baseDamage * damageMultiplier : baseDamage

    const newProjectile: Projectile = {
      id: `proj-${Date.now()}-${Math.random()}`,
      position: { ...shooter.position },
      velocity: { x: direction.x * 8, y: direction.y * 8 },
      damage: finalDamage,
      ownerId: shooter.id
    }

    setProjectiles(prev => [...prev, newProjectile])
  }

  const updateGame = () => {
    const currentTime = Date.now()

    // Update bots with AI
    setBots(prevBots =>
      prevBots.map(bot => updateBotAI(bot, prevBots, enemies, currentTime))
    )

    // Update enemies with AI
    setEnemies(prevEnemies =>
      prevEnemies.map(enemy => updateEnemyAI(enemy, bots, player, currentTime))
    )

    // Update projectiles
    setProjectiles(prevProjectiles => {
      const updated = prevProjectiles.map(proj => ({
        ...proj,
        position: {
          x: proj.position.x + proj.velocity.x,
          y: proj.position.y + proj.velocity.y
        }
      }))

      // Check collisions
      return updated.filter(proj => {
        // Out of bounds
        if (proj.position.x < 0 || proj.position.x > 950 ||
            proj.position.y < 0 || proj.position.y > 500) {
          return false
        }

        // Hit detection
        const shooter = proj.ownerId

        if (shooter.startsWith('bot') || shooter === 'player') {
          // Check enemy hits
          const hitEnemy = enemies.find(enemy =>
            enemy.health > 0 && distance(proj.position, enemy.position) < 25
          )

          if (hitEnemy) {
            setEnemies(prev => prev.map(enemy => {
              if (enemy.id === hitEnemy.id) {
                const newHealth = enemy.health - proj.damage
                if (newHealth <= 0) {
                  setStats(s => ({
                    ...s,
                    enemiesDefeated: s.enemiesDefeated + 1,
                    damageDealt: s.damageDealt + proj.damage,
                    botKills: shooter.startsWith('bot') ? s.botKills + 1 : s.botKills
                  }))
                  createExplosion(enemy.position)
                }
                return { ...enemy, health: newHealth }
              }
              return enemy
            }))

            addFloatingText(hitEnemy.position, `-${Math.round(proj.damage)}`)
            return false
          }
        } else {
          // Enemy projectile - check bot and player hits
          const hitBot = bots.find(bot =>
            bot.health > 0 && distance(proj.position, bot.position) < 25
          )

          if (hitBot) {
            setBots(prev => prev.map(bot => {
              if (bot.id === hitBot.id) {
                const newHealth = bot.health - proj.damage
                if (newHealth <= 0) {
                  createExplosion(bot.position)
                }
                return { ...bot, health: newHealth }
              }
              return bot
            }))

            addFloatingText(hitBot.position, `-${Math.round(proj.damage)}`)
            return false
          }

          if (distance(proj.position, player.position) < 25) {
            setPlayer(prev => ({ ...prev, health: prev.health - proj.damage }))
            addFloatingText(player.position, `-${Math.round(proj.damage)}`)
            return false
          }
        }

        return true
      })
    })

    // Clean up floating texts
    setFloatingTexts(prev =>
      prev.filter(text => Date.now() - text.timestamp < 1000)
    )

    // Check for wave completion
    const aliveEnemies = enemies.filter(e => e.health > 0).length
    if (aliveEnemies === 0 && isRunning && enemies.length > 0) {
      setTimeout(() => {
        setStats(s => ({ ...s, waveNumber: s.waveNumber + 1 }))
        spawnEnemyWave(stats.waveNumber + 1)
      }, 2000)
    }
  }

  const addFloatingText = (position: Position, text: string) => {
    setFloatingTexts(prev => [...prev, {
      id: `text-${Date.now()}-${Math.random()}`,
      position: { ...position },
      text,
      timestamp: Date.now()
    }])
  }

  const createExplosion = (position: Position) => {
    const explosion = document.createElement('div')
    explosion.className = 'explosion'
    explosion.style.left = `${position.x}px`
    explosion.style.top = `${position.y}px`
    battlefieldRef.current?.appendChild(explosion)
    setTimeout(() => explosion.remove(), 500)
  }

  const stopSimulation = () => {
    setIsRunning(false)
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current)
    }
  }

  const getStateIcon = (state: Entity['state']) => {
    switch (state) {
      case 'attacking': return '⚔️'
      case 'covering': return '🛡️'
      case 'flanking': return '🔄'
      case 'moving': return '🏃'
      default: return '👁️'
    }
  }

  return (
    <div className="container">
      <div className="header">
        <h1>SmartTeammates</h1>
        <p>Advanced AI Bot Simulation by Skyline</p>
      </div>

      <div className="main-grid">
        <div className="mod-options-panel">
          <h2>⚙️ Mod Options</h2>

          <div className="option-group">
            <label>Damage Multiplier</label>
            <input
              type="range"
              min="1"
              max="5"
              step="0.5"
              value={damageMultiplier}
              onChange={(e) => setDamageMultiplier(parseFloat(e.target.value))}
              disabled={isRunning}
            />
            <div className="value-display">{damageMultiplier}x</div>
          </div>

          <div className="option-group">
            <label>Movement Speed</label>
            <div className="speed-buttons">
              {(['Standard', 'Fast', 'Very Fast'] as MovementSpeed[]).map(speed => (
                <button
                  key={speed}
                  className={`speed-button ${movementSpeed === speed ? 'active' : ''}`}
                  onClick={() => setMovementSpeed(speed)}
                  disabled={isRunning}
                >
                  {speed}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="simulation-area">
          <div className="controls">
            {!isRunning ? (
              <button className="control-button primary" onClick={initializeGame}>
                ▶️ Start Simulation
              </button>
            ) : (
              <button className="control-button danger" onClick={stopSimulation}>
                ⏸️ Stop Simulation
              </button>
            )}
          </div>

          <div className="battlefield" ref={battlefieldRef}>
            {/* Player */}
            {player.health > 0 && (
              <div
                className="entity player"
                style={{
                  left: `${player.position.x}px`,
                  top: `${player.position.y}px`
                }}
              >
                P
                <div className="health-bar">
                  <div
                    className="health-fill"
                    style={{ width: `${(player.health / player.maxHealth) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {/* Bots */}
            {bots.map(bot => bot.health > 0 && (
              <div
                key={bot.id}
                className="entity bot"
                style={{
                  left: `${bot.position.x}px`,
                  top: `${bot.position.y}px`
                }}
              >
                B
                <div className="health-bar">
                  <div
                    className="health-fill"
                    style={{ width: `${(bot.health / bot.maxHealth) * 100}%` }}
                  />
                </div>
                <div className="ai-indicator">{getStateIcon(bot.state)}</div>
              </div>
            ))}

            {/* Enemies */}
            {enemies.map(enemy => enemy.health > 0 && (
              <div
                key={enemy.id}
                className="entity enemy"
                style={{
                  left: `${enemy.position.x}px`,
                  top: `${enemy.position.y}px`
                }}
              >
                E
                <div className="health-bar">
                  <div
                    className="health-fill"
                    style={{ width: `${(enemy.health / enemy.maxHealth) * 100}%` }}
                  />
                </div>
              </div>
            ))}

            {/* Projectiles */}
            {projectiles.map(proj => (
              <div
                key={proj.id}
                className="projectile"
                style={{
                  left: `${proj.position.x}px`,
                  top: `${proj.position.y}px`
                }}
              />
            ))}

            {/* Floating damage text */}
            {floatingTexts.map(text => (
              <div
                key={text.id}
                className="floating-damage"
                style={{
                  left: `${text.position.x}px`,
                  top: `${text.position.y}px`
                }}
              >
                {text.text}
              </div>
            ))}
          </div>

          <div className="stats-panel">
            <div className="stat-card">
              <h3>Wave</h3>
              <div className="value">{stats.waveNumber}</div>
            </div>
            <div className="stat-card">
              <h3>Enemies Defeated</h3>
              <div className="value">{stats.enemiesDefeated}</div>
            </div>
            <div className="stat-card">
              <h3>Bot Kills</h3>
              <div className="value">{stats.botKills}</div>
            </div>
            <div className="stat-card">
              <h3>Total Damage</h3>
              <div className="value">{Math.round(stats.damageDealt)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
