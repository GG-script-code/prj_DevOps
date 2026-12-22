import styles from './ArticleCard.module.css';

const MAX_ABSTRACT = 180;

function truncate(text) {
  return text.length <= MAX_ABSTRACT
    ? text
    : `${text.slice(0, MAX_ABSTRACT).trimEnd()}…`;
}

/**
 * Card riutilizzabile per un articolo NYT.
 *
 * @param {object} article  - articolo nel formato restituito dal back end
 * @param {string} variant  - 'hero' | 'default' | 'compact'
 */
export default function ArticleCard({ article, variant = 'default' }) {
  return (
    <article className={`${styles.card} ${styles[variant]}`}>
      {article.imageUrl && (
        <div className={styles.imageWrapper}>
          <img
            src={article.imageUrl}
            alt=""
            className={styles.image}
            loading="lazy"
          />
        </div>
      )}

      <div className={styles.content}>
        {article.section && (
          <span className={styles.section}>{article.section}</span>
        )}

        <h2 className={styles.title}>
          <a href={article.url} target="_blank" rel="noopener noreferrer">
            {article.title}
          </a>
        </h2>

        {article.abstract && variant !== 'compact' && (
          <p className={styles.abstract}>{truncate(article.abstract)}</p>
        )}

        {article.byline && (
          <span className={styles.byline}>{article.byline}</span>
        )}
      </div>
    </article>
  );
}
