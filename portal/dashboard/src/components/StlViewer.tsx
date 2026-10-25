// StlViewer — click-to-load 3D STL preview modal (additive UX; original Sic
// portal shows only name+download). Parse path: authenticated fetch (Bearer,
// FP §12) → ArrayBuffer → STLLoader.parse → centered/fit mesh → OrbitControls.
// three is dynamically imported only when the modal opens (code-split; each
// demo STL is ~13-20 MiB, no reason to pay three.js cost on page load).
import { useEffect, useRef, useState } from 'react'
import { tokenStore } from '../api'

export default function StlViewer({
  path,
  fileName,
  onClose,
}: {
  /** `/files/<guid>?field=…` path (already relative to /api). */
  path: string
  fileName: string
  onClose: () => void
}) {
  const mountRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [errMsg, setErrMsg] = useState('')

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    let disposed = false
    let renderer: import('three').WebGLRenderer | null = null
    let raf = 0
    let resizeObs: ResizeObserver | null = null
    // dispose() for everything the effect creates (geometry lives on the mesh;
    // controls listen on the canvas; scene graph is owned by us).
    const cleanups: Array<() => void> = []

    ;(async () => {
      try {
        // Lazy-load three + addons only on first open.
        const THREE = await import('three')
        const { STLLoader } = await import('three/examples/jsm/loaders/STLLoader.js')
        const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js')
        if (disposed) return

        // Authenticated blob fetch (never a ?token= URL).
        const token = tokenStore.get()
        const res = await fetch(`/api${path}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        if (!res.ok) throw new Error(`Load failed (${res.status})`)
        const buf = await res.arrayBuffer()
        if (disposed) return

        // Parse mesh. STL = raw triangles; normals recomputed for lighting.
        const geometry = new STLLoader().parse(buf)
        geometry.computeVertexNormals()
        geometry.computeBoundingBox()
        cleanups.push(() => geometry.dispose())

        // Center + scale to unit box so any STL (units unknown) fits the view.
        geometry.center()
        const box = geometry.boundingBox!
        const size = new THREE.Vector3()
        box.getSize(size)
        const maxDim = Math.max(size.x, size.y, size.z) || 1
        const scale = 1.6 / maxDim

        const scene = new THREE.Scene()
        scene.background = new THREE.Color('#10160a') // app bg — no stark white box

        const material = new THREE.MeshStandardMaterial({
          color: '#a5d075', // olive-primary family — matches portal accent
          metalness: 0.15,
          roughness: 0.55,
          flatShading: false,
        })
        cleanups.push(() => material.dispose())

        const mesh = new THREE.Mesh(geometry, material)
        mesh.scale.setScalar(scale)
        scene.add(mesh)

        // Key + fill + ambient: mesh must read in 3D without user lighting.
        const key = new THREE.DirectionalLight('#ffffff', 1.4)
        key.position.set(2, 3, 2)
        const fill = new THREE.DirectionalLight('#cfe2b8', 0.5)
        fill.position.set(-2, -1, -2)
        scene.add(key, fill, new THREE.AmbientLight('#889988', 0.45))

        const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100)
        camera.position.set(2.2, 1.8, 2.2)

        renderer = new THREE.WebGLRenderer({ antialias: true })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
        mount.appendChild(renderer.domElement)
        renderer.domElement.style.width = '100%'
        renderer.domElement.style.height = '100%'
        renderer.domElement.style.display = 'block'
        cleanups.push(() => renderer?.domElement.remove())

        const controls = new OrbitControls(camera, renderer.domElement)
        controls.enableDamping = true
        cleanups.push(() => controls.dispose())

        // Fit canvas to the modal body (modal has fixed aspect via CSS).
        const resize = () => {
          const w = mount.clientWidth || 1
          const h = mount.clientHeight || 1
          camera.aspect = w / h
          camera.updateProjectionMatrix()
          renderer?.setSize(w, h, false)
        }
        resize()
        resizeObs = new ResizeObserver(resize)
        resizeObs.observe(mount)

        const render = () => {
          if (disposed) return
          raf = requestAnimationFrame(render)
          controls.update()
          renderer?.render(scene, camera)
        }
        render()

        setStatus('ready')
      } catch (err) {
        if (!disposed) {
          setErrMsg(err instanceof Error ? err.message : 'Failed to load STL')
          setStatus('error')
        }
      }
    })()

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      resizeObs?.disconnect()
      // Reverse order: controls/canvas before geometry/material.
      for (const fn of cleanups.reverse()) fn()
    }
  }, [path])

  // Escape closes (same affordance as the image lightbox).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
      onClick={onClose}
      data-testid="stl-viewer"
    >
      <div
        className="bg-[--bg-primary] border border-[--border-light] rounded-lg w-full max-w-4xl h-[80vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[--border-light]">
          <p className="text-sm text-[--charcoal] break-all" data-testid="stl-viewer-title">
            {fileName}
          </p>
          <button
            type="button"
            className="btn btn-ghost btn-sm text-xs"
            onClick={onClose}
            data-testid="stl-viewer-close"
          >
            Close
          </button>
        </div>
        <div className="relative flex-1 min-h-0">
          {status === 'loading' && (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-[--fg-muted]">
              Loading 3D preview…
            </div>
          )}
          {status === 'error' && (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-[--red]">
              {errMsg}
            </div>
          )}
          <div ref={mountRef} className="absolute inset-0" data-testid="stl-viewer-canvas" />
        </div>
        <p className="px-4 py-2 text-xs-mono text-[--fg-muted] border-t border-[--border-light]">
          Drag to rotate · scroll to zoom · right-drag to pan
        </p>
      </div>
    </div>
  )
}
