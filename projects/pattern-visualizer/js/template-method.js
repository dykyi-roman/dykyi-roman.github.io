/* ===== Template Method Pattern ===== */

PV.patterns['template-method'] = {};

PV.patterns['template-method'].modes = [
    { id: 'mining', label: 'Data Mining', desc: 'A DataMiner abstract class defines a mine() template method with a fixed algorithm skeleton: openFile → extractData → parseData → analyze → sendReport. Subclasses (CSVMiner, JSONMiner, XMLMiner) override the variable steps while the invariant steps remain in the base class.' }
];

PV.patterns['template-method'].depRules = [
    { name: 'DataMiner (Abstract Class)', role: 'Defines mine() template method with algorithm skeleton' },
    { name: 'CSVMiner', role: 'Overrides steps for CSV file processing' },
    { name: 'JSONMiner', role: 'Overrides steps for JSON file processing' },
    { name: 'XMLMiner', role: 'Overrides steps for XML file processing' }
];

PV.patterns['template-method'].details = {
    mining: {
        principles: [
            'Define algorithm skeleton: the template method outlines the steps, subclasses fill in the details',
            'Hollywood Principle: \'Don\'t call us, we\'ll call you\' — the base class calls subclass methods',
            'Code reuse: common steps (analyze, sendReport) live in the base class, not duplicated',
            'Open/Closed Principle: new miners can be added by subclassing without changing the template',
            'Inversion of Control: the base class controls the algorithm flow, subclasses customize steps'
        ],
        concepts: [
            { term: 'Template Method', definition: 'The mine() method that defines the algorithm skeleton. It calls abstract and concrete methods in a specific order.' },
            { term: 'Abstract Class', definition: 'DataMiner declares the template method and abstract steps (openFile, extractData, parseData) that subclasses must implement.' },
            { term: 'Concrete Class', definition: 'CSVMiner, JSONMiner, XMLMiner — each overrides the abstract steps to handle their specific file format.' },
            { term: 'Hook Method', definition: 'Optional methods with default implementation that subclasses can override for additional customization points.' }
        ],
        tradeoffs: {
            pros: [
                'Eliminates code duplication — common logic stays in the base class',
                'Provides a clear algorithm structure that\'s easy to understand',
                'Subclasses customize only the parts that vary — less code to write',
                'Enforces consistent algorithm structure across all variants'
            ],
            cons: [
                'Requires inheritance — limits flexibility compared to composition-based patterns',
                'More steps in the template mean more methods to override',
                'Violates Liskov Substitution if subclasses suppress base class steps',
                'Can be hard to maintain when the template has many optional hook methods'
            ],
            whenToUse: 'Use when you have several classes with similar algorithms that differ only in certain steps, when you want to let subclasses extend specific steps of an algorithm without changing its structure, or when you want to control the extension points available to subclasses.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('template-method', 'mining', {
    request: 'Data mining pipeline via Template Method',

    view: function(v) {
        var steps = ['#openFile(path)', '#extractData(file)', '#parseData(rawData)'];
        var declare = steps.map(function(text) { return { text: text, abstract: true }; });
        return v.row([
            v.cls('tm-client', 'Client', { methods: ['report()'], tip: ['client', 'Creates the miner it needs and calls only mine()'] }),
            v.cls('tm-abstract', 'DataMiner', { stereotype: 'abstract', methods: ['mine(path): string'].concat(declare, ['#analyze(data)', '#sendReport(analysis)']), tip: ['abstract', 'DataMiner defines mine() template with abstract steps for subclasses to override'] })
        ], { gap: 170, style: 'align-items:center;margin-top:20px' }) +
        v.row([
            v.col([
                v.cls('tm-csv', 'CSVMiner', { methods: steps, tip: ['csv', 'CSVMiner overrides openFile/extractData/parseData for CSV files'] }),
                v.obj('tm-obj-csv', ':CSVMiner', { tip: ['obj-csv', 'Runtime CSVMiner instance after mining pipeline'] })
            ]),
            v.col([
                v.cls('tm-json', 'JSONMiner', { methods: steps, tip: ['json', 'JSONMiner overrides openFile/extractData/parseData for JSON files'] }),
                v.obj('tm-obj-json', ':JSONMiner', { tip: ['obj-json', 'Runtime JSONMiner instance — same template, different format'] })
            ]),
            v.cls('tm-xml', 'XMLMiner', { methods: steps, tip: ['xml', 'XMLMiner overrides openFile/extractData/parseData for XML files'] })
        ], { gap: 100, style: 'margin-top:70px' });
    },
    relations: [
        ['tm-client', 'tm-abstract', 'depend'],
        ['tm-csv', 'tm-abstract', 'inherit'],
        ['tm-json', 'tm-abstract', 'inherit'],
        ['tm-xml', 'tm-abstract', 'inherit']
    ],
    steps: [
        { elementId: 'tm-obj-csv', label: 'new CSVMiner()',
              description: 'The client chooses the subclass, and with it the file format', logType: 'CREATE', arrowFromId: 'tm-client', spawnId: 'tm-obj-csv' },
        { elementId: 'tm-abstract', label: 'mine("people.csv")',
              description: 'mine() is inherited: the order of the steps is written once, in DataMiner', logType: 'REQUEST', arrowFromId: 'tm-client' },
        { elementId: 'tm-csv', label: 'openFile("people.csv")',
              description: 'Step 1 belongs to the subclass: the base class calls down', logType: 'FLOW' },
        { elementId: 'tm-csv', label: 'extractData(file)',
              description: 'Step 2: the text is read from the file', logType: 'FLOW', arrowFromId: 'tm-abstract' },
        { elementId: 'tm-csv', label: 'parseData(rawData)',
              description: 'Step 3: CSV lines become records', logType: 'FLOW', arrowFromId: 'tm-abstract' },
        { elementId: 'tm-abstract', label: 'analyze(data)',
              description: 'Step 4 is common to all formats, so it stays in the base class', logType: 'FLOW', noArrowFromPrev: true },
        { elementId: 'tm-abstract', label: 'sendReport(analysis)',
              description: 'Step 5 is common too', logType: 'FLOW', noArrowFromPrev: true },
        { elementId: 'tm-client', label: 'return "Analyzed 2 records"',
              description: 'The client gets the finished analysis', logType: 'RESPONSE' },
        { elementId: 'tm-obj-json', label: 'new JSONMiner()',
              description: 'Another format, another subclass', logType: 'CREATE', arrowFromId: 'tm-client', spawnId: 'tm-obj-json' },
        { elementId: 'tm-abstract', label: 'mine("people.json")',
              description: 'The same mine(), not a line of it repeated', logType: 'REQUEST', arrowFromId: 'tm-client' },
        { elementId: 'tm-json', label: 'openFile(), extractData(), parseData()',
              description: 'Only the three format-specific steps are different', logType: 'FLOW' },
        { elementId: 'tm-client', label: 'return "Analyzed 2 records"',
              description: 'After the common analyze() and sendReport() the client gets the same kind of result', logType: 'RESPONSE', arrowFromId: 'tm-abstract' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['template-method'].codeExamples = {
    mining: {
        php: `<?php
declare(strict_types=1);

abstract class DataMiner
{
    /** Template method — defines the algorithm skeleton */
    final public function mine(string $path): string
    {
        $file    = $this->openFile($path);
        $rawData = $this->extractData($file);
        $data    = $this->parseData($rawData);
        $analysis = $this->analyze($data);
        $this->sendReport($analysis);

        return $analysis;
    }

    abstract protected function openFile(string $path): mixed;
    abstract protected function extractData(mixed $file): string;
    abstract protected function parseData(string $rawData): array;

    protected function analyze(array $data): string
    {
        return sprintf('Analyzed %d records', count($data));
    }

    protected function sendReport(string $analysis): void
    {
        // Send report via email — common for all miners
    }
}

class CSVMiner extends DataMiner
{
    protected function openFile(string $path): mixed
    {
        return fopen($path, 'r');
    }

    protected function extractData(mixed $file): string
    {
        $content = stream_get_contents($file);
        fclose($file);
        return $content;
    }

    protected function parseData(string $rawData): array
    {
        $lines = explode("\\n", trim($rawData));
        $headers = str_getcsv(array_shift($lines), escape: '');
        return array_map(
            fn(string $line) => array_combine($headers, str_getcsv($line, escape: '')),
            $lines
        );
    }
}

class JSONMiner extends DataMiner
{
    protected function openFile(string $path): mixed
    {
        return file_get_contents($path);
    }

    protected function extractData(mixed $file): string
    {
        return $file;
    }

    protected function parseData(string $rawData): array
    {
        return json_decode($rawData, true, 512, JSON_THROW_ON_ERROR);
    }
}

class XMLMiner extends DataMiner
{
    protected function openFile(string $path): mixed
    {
        return simplexml_load_file($path);
    }

    protected function extractData(mixed $file): string
    {
        return $file->asXML();
    }

    protected function parseData(string $rawData): array
    {
        $records = [];
        foreach (simplexml_load_string($rawData)->children() as $item) {
            $records[] = (array) $item;
        }

        return $records;
    }
}

// Client
$path = tempnam(sys_get_temp_dir(), 'people');
file_put_contents($path, "name,age\\nAnn,30\\nBob,25\\n");

$miner = new CSVMiner();
echo $miner->mine($path), PHP_EOL; // Analyzed 2 records

unlink($path);`,

        go: `package main

import (
	"encoding/csv"
	"encoding/json"
	"encoding/xml"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
)

// Steps interface — each miner implements these
type MiningSteps interface {
	OpenFile(path string) (any, error)
	ExtractData(file any) (string, error)
	ParseData(raw string) ([]map[string]any, error)
}

// Template function — defines the algorithm skeleton
func Mine(s MiningSteps, path string) (string, error) {
	file, err := s.OpenFile(path)
	if err != nil {
		return "", err
	}
	raw, err := s.ExtractData(file)
	if err != nil {
		return "", err
	}
	data, err := s.ParseData(raw)
	if err != nil {
		return "", err
	}
	analysis := Analyze(data)
	SendReport(analysis)
	return analysis, nil
}

func Analyze(data []map[string]any) string {
	return fmt.Sprintf("Analyzed %d records", len(data))
}

func SendReport(analysis string) {
	// Send report via email
}

// CSVMiner
type CSVMiner struct{}

func (c CSVMiner) OpenFile(path string) (any, error) {
	return os.Open(path)
}

func (c CSVMiner) ExtractData(file any) (string, error) {
	f := file.(*os.File)
	defer f.Close()
	buf, err := io.ReadAll(f)
	return string(buf), err
}

func (c CSVMiner) ParseData(raw string) ([]map[string]any, error) {
	r := csv.NewReader(strings.NewReader(raw))
	records, err := r.ReadAll()
	if err != nil || len(records) < 2 {
		return nil, err
	}
	headers := records[0]
	var result []map[string]any
	for _, row := range records[1:] {
		m := make(map[string]any)
		for i, h := range headers {
			m[h] = row[i]
		}
		result = append(result, m)
	}
	return result, nil
}

// JSONMiner
type JSONMiner struct{}

func (j JSONMiner) OpenFile(path string) (any, error) {
	return os.ReadFile(path)
}

func (j JSONMiner) ExtractData(file any) (string, error) {
	return string(file.([]byte)), nil
}

func (j JSONMiner) ParseData(raw string) ([]map[string]any, error) {
	var data []map[string]any
	err := json.Unmarshal([]byte(raw), &data)
	return data, err
}

// XMLMiner
type XMLMiner struct{}

func (x XMLMiner) OpenFile(path string) (any, error) {
	return os.ReadFile(path)
}

func (x XMLMiner) ExtractData(file any) (string, error) {
	return string(file.([]byte)), nil
}

func (x XMLMiner) ParseData(raw string) ([]map[string]any, error) {
	var doc struct {
		Items []struct {
			Fields []struct {
				XMLName xml.Name
				Value   string \`xml:",chardata"\`
			} \`xml:",any"\`
		} \`xml:"item"\`
	}
	if err := xml.Unmarshal([]byte(raw), &doc); err != nil {
		return nil, err
	}

	var result []map[string]any
	for _, item := range doc.Items {
		record := make(map[string]any)
		for _, field := range item.Fields {
			record[field.XMLName.Local] = field.Value
		}
		result = append(result, record)
	}
	return result, nil
}

func main() {
	path := filepath.Join(os.TempDir(), "people.csv")
	if err := os.WriteFile(path, []byte("name,age\\nAnn,30\\nBob,25\\n"), 0o600); err != nil {
		fmt.Println(err)
		return
	}
	defer os.Remove(path)

	result, err := Mine(CSVMiner{}, path)
	if err != nil {
		fmt.Println(err)
		return
	}
	fmt.Println(result) // Analyzed 2 records
}`,

        python: `from abc import ABC, abstractmethod
from typing import Any, override
import csv
import json
import tempfile
import xml.etree.ElementTree as ET
from io import StringIO
from pathlib import Path


class DataMiner(ABC):
    """Abstract class with the template method mine()."""

    def mine(self, path: str) -> str:
        """Template method — defines the algorithm skeleton."""
        file = self.open_file(path)
        raw_data = self.extract_data(file)
        data = self.parse_data(raw_data)
        analysis = self.analyze(data)
        self.send_report(analysis)
        return analysis

    @abstractmethod
    def open_file(self, path: str) -> Any: ...

    @abstractmethod
    def extract_data(self, file: Any) -> str: ...

    @abstractmethod
    def parse_data(self, raw_data: str) -> list[dict]: ...

    def analyze(self, data: list[dict]) -> str:
        return f"Analyzed {len(data)} records"

    def send_report(self, analysis: str) -> None:
        pass  # Send report via email


class CSVMiner(DataMiner):
    @override
    def open_file(self, path: str) -> Any:
        return open(path, newline="")

    @override
    def extract_data(self, file: Any) -> str:
        with file:
            return file.read()

    @override
    def parse_data(self, raw_data: str) -> list[dict]:
        reader = csv.DictReader(StringIO(raw_data))
        return [dict(row) for row in reader]


class JSONMiner(DataMiner):
    @override
    def open_file(self, path: str) -> Any:
        return open(path)

    @override
    def extract_data(self, file: Any) -> str:
        with file:
            return file.read()

    @override
    def parse_data(self, raw_data: str) -> list[dict]:
        return json.loads(raw_data)


class XMLMiner(DataMiner):
    @override
    def open_file(self, path: str) -> Any:
        return ET.parse(path)

    @override
    def extract_data(self, file: Any) -> str:
        return ET.tostring(file.getroot(), encoding="unicode")

    @override
    def parse_data(self, raw_data: str) -> list[dict]:
        root = ET.fromstring(raw_data)
        return [{child.tag: child.text for child in item} for item in root]


# Client
with tempfile.TemporaryDirectory() as folder:
    path = Path(folder) / "people.csv"
    path.write_text("name,age\\nAnn,30\\nBob,25\\n")

    miner = CSVMiner()
    print(miner.mine(str(path)))  # Analyzed 2 records`,

        rust: `use std::fs;
use std::error::Error;

trait DataMiner {
    /// Template method — defines the algorithm skeleton
    fn mine(&self, path: &str) -> Result<String, Box<dyn Error>> {
        let file = self.open_file(path)?;
        let raw = self.extract_data(&file)?;
        let data = self.parse_data(&raw)?;
        let analysis = self.analyze(&data);
        self.send_report(&analysis);
        Ok(analysis)
    }

    fn open_file(&self, path: &str) -> Result<String, Box<dyn Error>>;
    fn extract_data(&self, file: &str) -> Result<String, Box<dyn Error>>;
    fn parse_data(&self, raw: &str) -> Result<Vec<Vec<String>>, Box<dyn Error>>;

    fn analyze(&self, data: &[Vec<String>]) -> String {
        format!("Analyzed {} records", data.len())
    }

    fn send_report(&self, _analysis: &str) {
        // Send report via email
    }
}

struct CSVMiner;

impl DataMiner for CSVMiner {
    fn open_file(&self, path: &str) -> Result<String, Box<dyn Error>> {
        Ok(fs::read_to_string(path)?)
    }

    fn extract_data(&self, file: &str) -> Result<String, Box<dyn Error>> {
        Ok(file.to_string())
    }

    fn parse_data(&self, raw: &str) -> Result<Vec<Vec<String>>, Box<dyn Error>> {
        let mut lines = raw.lines();
        let _headers = lines.next(); // skip header row
        Ok(lines
            .map(|line| line.split(',').map(String::from).collect())
            .collect())
    }
}

struct JSONMiner;

impl DataMiner for JSONMiner {
    fn open_file(&self, path: &str) -> Result<String, Box<dyn Error>> {
        Ok(fs::read_to_string(path)?)
    }

    fn extract_data(&self, file: &str) -> Result<String, Box<dyn Error>> {
        Ok(file.to_string())
    }

    fn parse_data(&self, raw: &str) -> Result<Vec<Vec<String>>, Box<dyn Error>> {
        // Simplified: one object per line; real code would use the serde_json crate
        Ok(raw
            .lines()
            .map(|line| line.trim().trim_end_matches(','))
            .filter(|line| line.starts_with('{'))
            .map(|line| vec![line.to_string()])
            .collect())
    }
}

struct XMLMiner;

impl DataMiner for XMLMiner {
    fn open_file(&self, path: &str) -> Result<String, Box<dyn Error>> {
        Ok(fs::read_to_string(path)?)
    }

    fn extract_data(&self, file: &str) -> Result<String, Box<dyn Error>> {
        Ok(file.to_string())
    }

    fn parse_data(&self, raw: &str) -> Result<Vec<Vec<String>>, Box<dyn Error>> {
        // Simplified: one <item> per line; real code would use an XML crate
        Ok(raw
            .lines()
            .map(str::trim)
            .filter(|line| line.starts_with("<item"))
            .map(|line| vec![line.to_string()])
            .collect())
    }
}

fn main() -> Result<(), Box<dyn Error>> {
    let sources: [(&str, &str, Box<dyn DataMiner>); 3] = [
        ("people.csv", "name,age\\nAnn,30\\nBob,25\\n", Box::new(CSVMiner)),
        ("people.json", "[\\n{\\"name\\":\\"Ann\\"},\\n{\\"name\\":\\"Bob\\"}\\n]", Box::new(JSONMiner)),
        ("people.xml", "<people>\\n<item>Ann</item>\\n<item>Bob</item>\\n</people>", Box::new(XMLMiner)),
    ];

    for (name, content, miner) in &sources {
        let path = std::env::temp_dir().join(name);
        fs::write(&path, content)?;
        println!("{name}: {}", miner.mine(&path.to_string_lossy())?); // Analyzed 2 records
        fs::remove_file(&path)?;
    }
    Ok(())
}`
    }
};
