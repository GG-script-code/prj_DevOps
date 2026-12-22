import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import ArticleCard from './ArticleCard';

const mockArticle = {
  title: 'Test Article Title',
  abstract: 'This is a test abstract for the article.',
  byline: 'By Test Author',
  section: 'Technology',
  url: 'https://example.com/article',
  imageUrl: 'https://static01.nyt.com/img.jpg',
};

describe('ArticleCard', () => {
  it('mostra titolo, abstract e sezione', () => {
    render(<ArticleCard article={mockArticle} variant="default" />);
    expect(screen.getByText('Test Article Title')).toBeInTheDocument();
    expect(screen.getByText(/test abstract/i)).toBeInTheDocument();
    expect(screen.getByText('Technology')).toBeInTheDocument();
  });

  it('non mostra abstract nella variante compact', () => {
    render(<ArticleCard article={mockArticle} variant="compact" />);
    expect(screen.getByText('Test Article Title')).toBeInTheDocument();
    expect(screen.queryByText(/test abstract/i)).not.toBeInTheDocument();
  });

  it("mostra l'immagine come decorativa", () => {
    render(<ArticleCard article={mockArticle} variant="hero" />);
    // alt="" la esclude dai ruoli accessibili: la cerchiamo con querySelector
    const img = document.querySelector('img');
    expect(img).toHaveAttribute('src', 'https://static01.nyt.com/img.jpg');
    expect(img).toHaveAttribute('alt', '');
  });

  it('tronca gli abstract lunghi', () => {
    render(<ArticleCard article={{ ...mockArticle, abstract: 'a'.repeat(200) }} />);
    expect(screen.getByText(`${'a'.repeat(180)}…`)).toBeInTheDocument();
  });

  it('non renderizza immagine se manca', () => {
    const noImage = { ...mockArticle, imageUrl: null };
    render(<ArticleCard article={noImage} variant="default" />);
    expect(document.querySelector('img')).toBeNull();
  });

  it('apre il link in una nuova tab con rel sicuro', () => {
    render(<ArticleCard article={mockArticle} variant="default" />);
    const link = screen.getByRole('link', { name: 'Test Article Title' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
