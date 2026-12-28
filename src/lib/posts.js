import { supabase } from './supabase'
import { startOfTodayKST } from './time'

const COLUMNS = 'id,content,category,nickname,likes_count,image_url,created_at'
export const PAGE_SIZE = 20

async function run(buildQuery) {
  if (!supabase) throw new Error('Supabase 환경 변수가 없습니다.')
  const { data, error } = await buildQuery(supabase)
  if (error) {
    console.error('[supabase]', error.code, error.message)
    throw error
  }
  return data
}

export function fetchFeed({ category, before }) {
  return run((db) => {
    let query = db
      .from('posts')
      .select(COLUMNS)
      .eq('is_hidden', false)
      .order('created_at', { ascending: false })
      .limit(PAGE_SIZE)
    if (category) query = query.eq('category', category)
    if (before) query = query.lt('created_at', before)
    return query
  })
}

export function fetchTodayBest() {
  return run((db) =>
    db
      .from('posts')
      .select(COLUMNS)
      .eq('is_hidden', false)
      .gte('created_at', startOfTodayKST().toISOString())
      .order('likes_count', { ascending: false })
      .order('created_at', { ascending: true })
      .limit(10),
  )
}

export function createPost({ content, category, nickname, imageUrl = null }) {
  return run((db) =>
    db.from('posts').insert({ content, category, nickname, image_url: imageUrl }),
  )
}

export function incrementLikes(postId) {
  return run((db) => db.rpc('increment_likes', { post_id: postId }))
}

export function reportPost(postId) {
  return run((db) => db.rpc('report_post', { post_id: postId }))
}
