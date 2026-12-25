/* ===== Iterator Pattern ===== */

PV.patterns['iterator'] = {};

PV.patterns['iterator'].modes = [
    { id: 'playlist', label: 'Playlist', desc: 'A Playlist (aggregate) creates a PlaylistIterator that traverses its Song collection sequentially. The client uses hasNext()/next() to iterate without knowing the internal storage structure of the playlist.' }
];

PV.patterns['iterator'].depRules = [
    { name: 'Playlist (Aggregate)', role: 'Collection of songs that creates iterators' },
    { name: 'Iterator (interface)', role: 'Defines hasNext() and next() traversal contract' },
    { name: 'PlaylistIterator', role: 'Concrete iterator over Playlist songs' },
    { name: 'Song', role: 'Element being iterated over' }
];

PV.patterns['iterator'].details = {
    playlist: {
        principles: [
            'Encapsulate traversal: the iterator hides the internal structure of the collection',
            'Single Responsibility: the collection manages storage, the iterator manages traversal',
            'Uniform interface: all iterators share hasNext()/next() regardless of the underlying collection',
            'Open/Closed Principle: new iterator types can be added without modifying the collection',
            'Multiple traversals: different iterators can traverse the same collection simultaneously'
        ],
        concepts: [
            { term: 'Aggregate', definition: 'The Playlist collection that stores songs and provides a createIterator() factory method.' },
            { term: 'Iterator', definition: 'An interface declaring hasNext() and next() methods for sequential access to elements.' },
            { term: 'Concrete Iterator', definition: 'PlaylistIterator that maintains traversal state (current index) and knows how to access Playlist elements.' },
            { term: 'Element', definition: 'A Song object stored in the collection, accessed sequentially through the iterator.' }
        ],
        tradeoffs: {
            pros: [
                'Hides the internal structure of collections from clients',
                'Supports multiple simultaneous traversals of the same collection',
                'Provides a uniform interface for traversing different collection types',
                'Simplifies the collection interface by extracting traversal into its own class'
            ],
            cons: [
                'Overkill for simple collections that are easily traversed with a loop',
                'Can be less efficient than direct access for random-access collections',
                'Iterator state can become stale if the collection is modified during iteration',
                'Adds extra classes for each collection type'
            ],
            whenToUse: 'Use when you want to access a collection\'s elements without exposing its internal structure, when you need to support multiple traversal algorithms over a collection, or when you want a uniform interface for traversing different collection types.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('iterator', 'playlist', {
    request: 'Traverse playlist via Iterator pattern',

    view: function(v) {
        return v.row([
            v.cls('it-playlist', 'Playlist', { fields: ['songs: Song[]'], methods: ['addSong(song)', 'createIterator(): Iterator', 'getSongs(): Song[]'], tip: ['playlist', 'Playlist stores songs and creates iterators for traversal'] }),
            v.cls('it-client', 'Client', { methods: ['playAll(playlist)'], tip: ['client', 'Knows only createIterator(), hasNext() and next()'] }),
            v.cls('it-iterator', 'Iterator', { stereotype: 'interface', methods: [{ text: 'hasNext(): bool', abstract: true }, { text: 'next(): Song', abstract: true }], tip: ['iterator', 'Iterator interface — declares hasNext() and next() methods'] })
        ], { gap: 110, style: 'align-items:center' }) +
        v.row([
            v.cls('it-song', 'Song', { fields: ['+title: string', '+artist: string', '+duration: int'], tip: ['song', 'Song is an element of the collection'] }),
            v.cls('it-concrete', 'PlaylistIterator', {
                fields: ['playlist: Playlist', { text: 'index: int =', live: 'it-val-index', value: '0' }],
                methods: ['hasNext(): bool', 'next(): Song'],
                tip: ['concrete', 'PlaylistIterator walks one playlist and keeps the current index']
            })
        ], { gap: 330, style: 'margin-top:20px' }) +
        v.obj('it-obj-iter', ':PlaylistIterator', { tip: ['obj-iter', 'PlaylistIterator instance after completing traversal'] }) +
        v.row([
            v.obj('it-obj-song1', 'Bohemian Rhapsody', { visible: true, tip: ['song1', 'The first song in the playlist, songs[0]'] }),
            v.obj('it-obj-song2', 'Imagine', { visible: true, tip: ['song2', 'The second song in the playlist, songs[1]'] }),
            v.obj('it-obj-song3', 'Hotel California', { visible: true, tip: ['song3', 'The third song in the playlist, songs[2]'] })
        ], { gap: 90, style: 'margin-top:50px' });
    },
    relations: [
        ['it-client', 'it-playlist', 'depend'],
        ['it-client', 'it-iterator', 'depend'],
        ['it-playlist', 'it-song', 'aggregate'],
        ['it-concrete', 'it-iterator', 'implement'],
        ['it-concrete', 'it-playlist', 'aggregate']
    ],
    steps: [
        { elementId: 'it-playlist', label: 'createIterator()',
              description: 'The client does not ask how the songs are stored, only for a way to walk them', logType: 'REQUEST', arrowFromId: 'it-client' },
        { elementId: 'it-obj-iter', label: 'new PlaylistIterator(this)',
              description: 'The iterator remembers the playlist and its own position: index = 0', logType: 'CREATE', spawnId: 'it-obj-iter' },
        { elementId: 'it-obj-iter', label: 'hasNext(): true',
              description: '0 is less than 3, so there is something to play', logType: 'REQUEST', arrowFromId: 'it-client' },
        { elementId: 'it-obj-iter', label: 'next()',
              description: 'The client asks for the next song', logType: 'REQUEST', arrowFromId: 'it-client' },
        { elementId: 'it-obj-song1', label: 'songs[0]',
              description: 'The iterator returns the first song and moves its index to 1', logType: 'FLOW', values: { 'it-val-index': '1' } },
        { elementId: 'it-obj-iter', label: 'next()',
              description: 'The same call again: the position lives in the iterator, not in the client', logType: 'REQUEST', arrowFromId: 'it-client' },
        { elementId: 'it-obj-song2', label: 'songs[1]',
              description: 'The second song, index = 2', logType: 'FLOW', values: { 'it-val-index': '2' } },
        { elementId: 'it-obj-iter', label: 'next()',
              description: 'And once more', logType: 'REQUEST', arrowFromId: 'it-client' },
        { elementId: 'it-obj-song3', label: 'songs[2]',
              description: 'The third song, index = 3', logType: 'FLOW', values: { 'it-val-index': '3' } },
        { elementId: 'it-obj-iter', label: 'hasNext(): false',
              description: '3 is not less than 3: the loop ends. Another iterator would start from 0 again', logType: 'REQUEST', arrowFromId: 'it-client' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['iterator'].codeExamples = {
    playlist: {
        php: `<?php
declare(strict_types=1);

namespace App; // PHP already has a global interface Iterator

readonly class Song
{
    public function __construct(
        public string $title,
        public string $artist,
        public int $duration,
    ) {}

    public function __toString(): string
    {
        return "{$this->title} by {$this->artist}";
    }
}

interface Iterator
{
    public function hasNext(): bool;
    public function next(): Song;
}

class Playlist
{
    /** @var list<Song> */
    private array $songs = [];

    public function addSong(Song $song): void
    {
        $this->songs[] = $song;
    }

    public function createIterator(): Iterator
    {
        return new PlaylistIterator($this);
    }

    /** @return list<Song> */
    public function getSongs(): array
    {
        return $this->songs;
    }
}

class PlaylistIterator implements Iterator
{
    private int $index = 0;

    public function __construct(
        private readonly Playlist $playlist,
    ) {}

    public function hasNext(): bool
    {
        return $this->index < count($this->playlist->getSongs());
    }

    public function next(): Song
    {
        if (!$this->hasNext()) {
            throw new \\OutOfBoundsException('No more songs');
        }
        return $this->playlist->getSongs()[$this->index++];
    }
}

// Client
$playlist = new Playlist();
$playlist->addSong(new Song('Bohemian Rhapsody', 'Queen', 354));
$playlist->addSong(new Song('Imagine', 'John Lennon', 183));
$playlist->addSong(new Song('Hotel California', 'Eagles', 391));

$iterator = $playlist->createIterator();
while ($iterator->hasNext()) {
    echo $iterator->next() . "\\n";
}`,

        go: `package main

import "fmt"

type Song struct {
	Title    string
	Artist   string
	Duration int
}

func (s Song) String() string {
	return fmt.Sprintf("%s by %s", s.Title, s.Artist)
}

type Iterator interface {
	HasNext() bool
	Next() Song
}

type Playlist struct {
	songs []Song
}

func (p *Playlist) AddSong(s Song) {
	p.songs = append(p.songs, s)
}

func (p *Playlist) CreateIterator() Iterator {
	return &PlaylistIterator{playlist: p, index: 0}
}

type PlaylistIterator struct {
	playlist *Playlist
	index    int
}

func (it *PlaylistIterator) HasNext() bool {
	return it.index < len(it.playlist.songs)
}

func (it *PlaylistIterator) Next() Song {
	song := it.playlist.songs[it.index]
	it.index++
	return song
}

func main() {
	playlist := &Playlist{}
	playlist.AddSong(Song{Title: "Bohemian Rhapsody", Artist: "Queen", Duration: 354})
	playlist.AddSong(Song{Title: "Imagine", Artist: "John Lennon", Duration: 183})
	playlist.AddSong(Song{Title: "Hotel California", Artist: "Eagles", Duration: 391})

	iter := playlist.CreateIterator()
	for iter.HasNext() {
		fmt.Println(iter.Next())
	}
}`,

        python: `from dataclasses import dataclass
from typing import Protocol


@dataclass(slots=True)
class Song:
    title: str
    artist: str
    duration: int

    def __str__(self) -> str:
        return f"{self.title} by {self.artist}"


class Iterator(Protocol):
    def has_next(self) -> bool: ...
    def next(self) -> Song: ...


class Playlist:
    def __init__(self) -> None:
        self._songs: list[Song] = []

    def add_song(self, song: Song) -> None:
        self._songs.append(song)

    def create_iterator(self) -> "PlaylistIterator":
        return PlaylistIterator(self)

    @property
    def songs(self) -> list[Song]:
        return self._songs


class PlaylistIterator:
    def __init__(self, playlist: Playlist) -> None:
        self._playlist = playlist
        self._index = 0

    def has_next(self) -> bool:
        return self._index < len(self._playlist.songs)

    def next(self) -> Song:
        if not self.has_next():
            raise StopIteration("No more songs")
        song = self._playlist.songs[self._index]
        self._index += 1
        return song

    def __iter__(self) -> "PlaylistIterator":
        return self

    def __next__(self) -> Song:
        if not self.has_next():
            raise StopIteration
        return self.next()


# Client
playlist = Playlist()
playlist.add_song(Song("Bohemian Rhapsody", "Queen", 354))
playlist.add_song(Song("Imagine", "John Lennon", 183))
playlist.add_song(Song("Hotel California", "Eagles", 391))

iterator = playlist.create_iterator()
while iterator.has_next():
    print(iterator.next())`,

        rust: `use std::fmt;

struct Song {
    title: String,
    artist: String,
    duration: u32,
}

impl fmt::Display for Song {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{} by {}", self.title, self.artist)
    }
}

struct Playlist {
    songs: Vec<Song>,
}

impl Playlist {
    fn new() -> Self {
        Self { songs: Vec::new() }
    }

    fn add_song(&mut self, song: Song) {
        self.songs.push(song);
    }

    fn create_iterator(&self) -> PlaylistIterator<'_> {
        PlaylistIterator { playlist: self, index: 0 }
    }
}

struct PlaylistIterator<'a> {
    playlist: &'a Playlist,
    index: usize,
}

impl<'a> PlaylistIterator<'a> {
    fn has_next(&self) -> bool {
        self.index < self.playlist.songs.len()
    }
}

impl<'a> Iterator for PlaylistIterator<'a> {
    type Item = &'a Song;

    fn next(&mut self) -> Option<Self::Item> {
        if self.has_next() {
            let song = &self.playlist.songs[self.index];
            self.index += 1;
            Some(song)
        } else {
            None
        }
    }
}

fn main() {
    let mut playlist = Playlist::new();
    playlist.add_song(Song {
        title: "Bohemian Rhapsody".into(),
        artist: "Queen".into(),
        duration: 354,
    });
    playlist.add_song(Song {
        title: "Imagine".into(),
        artist: "John Lennon".into(),
        duration: 183,
    });
    playlist.add_song(Song {
        title: "Hotel California".into(),
        artist: "Eagles".into(),
        duration: 391,
    });

    let iter = playlist.create_iterator();
    for song in iter {
        println!("{song}");
    }
}`
    }
}
