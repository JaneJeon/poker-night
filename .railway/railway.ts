// Everything the app runs on, and how. A push to master puts a new version live by itself and doesn't look in here: a change to this
// file counts once somebody has applied it (README, "Where it runs").
import {
  defineRailway,
  github,
  preserve,
  project,
  redis,
  service,
  volume
} from 'railway/iac'

export default defineRailway(() => {
  // Where the rooms are kept, so that any server can carry on any hand.
  const rooms = redis('Redis')
  // The scores and the unfinished hand of the table that keeps them on a disk. Whatever isn't in this file is deleted, so it stays in.
  const scores = volume('poker-table', { sizeMB: 5000 })

  const app = service('poker-night', {
    source: github('JaneJeon/poker-night', {
      branch: 'master',
      checkSuites: true
    }), // only what passed the checks goes live
    build: { builder: 'DOCKERFILE', dockerfilePath: 'Dockerfile' },
    start: 'node src/server.ts', // the same as in the Dockerfile, because an older one was once set by hand and would win
    healthcheck: '/health',
    healthcheckTimeout: 60,
    deploy: {
      restartPolicyType: 'ALWAYS',
      overlapSeconds: 10, // the old version stays this long after the new one has started. Only once there's no disk to share
      drainingSeconds: 10 // and then has this long to finish what it was doing
    },
    volumeMounts: { '/data': scores },
    env: {
      TABLE_KEY: preserve(), // the secret part of the family's link: it's kept there and never written here
      REDIS_URL: rooms.env.REDIS_URL
    }
  })

  return project('poker-night', { resources: [app, rooms, scores] })
})
