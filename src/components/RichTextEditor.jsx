import { useEffect, useRef, useState } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import {
  BoldIcon,
  ItalicIcon,
  BulletListIcon,
  OrderedListIcon,
  LinkIcon,
  UndoIcon,
  RedoIcon,
} from './icons'
import styles from './RichTextEditor.module.css'

function normalizeLinkUrl(value) {
  const trimmed = String(value || '').trim()
  if (!trimmed) return { error: 'Escribe una URL.' }

  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    return { error: 'Ese tipo de enlace no está permitido.' }
  }

  if (/^mailto:/i.test(trimmed)) {
    if (!/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(trimmed)) {
      return { error: 'Introduce un correo válido después de mailto:.' }
    }
    return { url: trimmed }
  }

  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return { url: `mailto:${trimmed}` }
  }

  let candidate = trimmed
  if (!/^[a-z][a-z0-9+.-]*:/i.test(candidate)) {
    candidate = `https://${candidate.replace(/^\/+/, '')}`
  }

  try {
    const parsed = new URL(candidate)
    if (!/^https?:$/.test(parsed.protocol) || !parsed.hostname) {
      return { error: 'Usa una URL que empiece por http://, https:// o mailto:.' }
    }
    return { url: parsed.href }
  } catch {
    return { error: 'La URL no es válida.' }
  }
}

export default function RichTextEditor({ value, onChange, placeholder, ariaLabel, describedBy }) {
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const [linkError, setLinkError] = useState('')
  const linkInputRef = useRef(null)
  const linkBtnRef = useRef(null)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
        strike: false,
        code: false,
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' },
      }),
      Placeholder.configure({ placeholder }),
    ],
    content: value,
    editorProps: {
      attributes: {
        id: 'email-editor-content',
        'aria-label': ariaLabel || 'Borrador del correo',
        ...(describedBy ? { 'aria-describedby': describedBy } : {}),
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      onChange(currentEditor.getHTML())
    },
  })

  useEffect(() => {
    if (!editor) return
    if (value === editor.getHTML()) return
    editor.commands.setContent(value || '', { emitUpdate: false })
  }, [editor, value])

  useEffect(() => {
    if (!linkOpen) return undefined
    const frame = requestAnimationFrame(() => {
      linkInputRef.current?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [linkOpen])

  if (!editor) return null

  const closeLinkPanel = (returnFocus = false) => {
    setLinkOpen(false)
    setLinkError('')
    if (returnFocus) {
      requestAnimationFrame(() => linkBtnRef.current?.focus())
    }
  }

  const handleLinkButton = () => {
    if (linkOpen) {
      closeLinkPanel(false)
      editor.chain().focus().run()
      return
    }
    const active = editor.isActive('link')
    const currentHref = active ? editor.getAttributes('link').href || '' : ''
    setLinkUrl(currentHref)
    setLinkError('')
    setLinkOpen(true)
  }

  const handleApplyLink = (event) => {
    event.preventDefault()
    const result = normalizeLinkUrl(linkUrl)
    if (result.error) {
      setLinkError(result.error)
      linkInputRef.current?.focus()
      return
    }

    const chain = editor.chain().focus()
    if (editor.isActive('link')) {
      chain.extendMarkRange('link')
    }
    chain.setLink({ href: result.url }).run()
    setLinkOpen(false)
    setLinkError('')
  }

  const handleRemoveLink = () => {
    editor.chain().focus().extendMarkRange('link').unsetLink().run()
    setLinkOpen(false)
    setLinkError('')
  }

  return (
    <div className={styles.root}>
      <div className={styles.toolbar} role="toolbar" aria-label="Formato de texto">
        <button
          type="button"
          className={`${styles.btn} ${editor.isActive('bold') ? styles.active : ''}`}
          onClick={() => editor.chain().focus().toggleBold().run()}
          aria-label="Negrita"
          aria-pressed={editor.isActive('bold')}
          title="Negrita (Ctrl+B)"
        >
          <BoldIcon />
        </button>
        <button
          type="button"
          className={`${styles.btn} ${editor.isActive('italic') ? styles.active : ''}`}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          aria-label="Cursiva"
          aria-pressed={editor.isActive('italic')}
          title="Cursiva (Ctrl+I)"
        >
          <ItalicIcon />
        </button>
        <span className={styles.sep} aria-hidden="true" />
        <button
          type="button"
          className={`${styles.btn} ${editor.isActive('bulletList') ? styles.active : ''}`}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          aria-label="Lista con viñetas"
          aria-pressed={editor.isActive('bulletList')}
          title="Lista con viñetas"
        >
          <BulletListIcon />
        </button>
        <button
          type="button"
          className={`${styles.btn} ${editor.isActive('orderedList') ? styles.active : ''}`}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          aria-label="Lista numerada"
          aria-pressed={editor.isActive('orderedList')}
          title="Lista numerada"
        >
          <OrderedListIcon />
        </button>
        <span className={styles.sep} aria-hidden="true" />
        <button
          type="button"
          className={styles.btn}
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          aria-label="Deshacer"
          title="Deshacer (Ctrl+Z)"
        >
          <UndoIcon />
        </button>
        <button
          type="button"
          className={styles.btn}
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          aria-label="Rehacer"
          title="Rehacer (Ctrl+Y)"
        >
          <RedoIcon />
        </button>
        <span className={styles.sep} aria-hidden="true" />
        <button
          ref={linkBtnRef}
          type="button"
          className={`${styles.btn} ${editor.isActive('link') ? styles.active : ''}`}
          onClick={handleLinkButton}
          aria-label={editor.isActive('link') ? 'Editar enlace' : 'Insertar enlace'}
          aria-pressed={editor.isActive('link')}
          aria-expanded={linkOpen}
          aria-controls="editor-link-panel"
          title="Enlace"
        >
          <LinkIcon />
        </button>
      </div>

      {linkOpen && (
        <form className={styles.linkPanel} id="editor-link-panel" onSubmit={handleApplyLink}>
          <label htmlFor="editor-link-url" className={styles.linkLabel}>
            URL del enlace
          </label>
          <div className={styles.linkRow}>
            <input
              ref={linkInputRef}
              id="editor-link-url"
              className={styles.linkInput}
              type="text"
              inputMode="url"
              autoComplete="off"
              placeholder="https://ejemplo.com o correo@dominio.com"
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault()
                  closeLinkPanel(true)
                }
              }}
              aria-invalid={linkError ? 'true' : 'false'}
              aria-describedby={linkError ? 'editor-link-error' : undefined}
            />
            <button type="submit" className={styles.linkApply}>
              Aplicar
            </button>
            {editor.isActive('link') && (
              <button type="button" className={styles.linkRemove} onClick={handleRemoveLink}>
                Quitar
              </button>
            )}
            <button type="button" className={styles.linkCancel} onClick={() => closeLinkPanel(true)}>
              Cancelar
            </button>
          </div>
          {linkError && (
            <p className={styles.linkError} id="editor-link-error" role="alert">
              {linkError}
            </p>
          )}
        </form>
      )}

      <EditorContent editor={editor} className={styles.content} />
    </div>
  )
}
