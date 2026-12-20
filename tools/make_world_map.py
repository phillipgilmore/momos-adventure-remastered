"""Print the foldout on US Letter, or use --tabloid for 17 x 11 inches."""
import argparse
import subprocess
from pathlib import Path
from build_art import check, print_map, SWAG


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview',type=Path,metavar='FILE.png',help='Render a preview with Poppler')
    parser.add_argument('--tabloid',action='store_true')
    args=parser.parse_args()
    check()
    SWAG.mkdir(exist_ok=True)
    name='momo_world_map_tabloid.pdf' if args.tabloid else 'momo_world_map.pdf'
    file=SWAG/name
    print_map(file,letter=not args.tabloid)
    print('Wrote',file)
    if args.preview:
        args.preview.parent.mkdir(parents=True,exist_ok=True)
        with args.preview.open('wb') as stream:
            subprocess.run(['pdftoppm','-scale-to','2112','-singlefile','-png',str(file)],
                           stdout=stream,check=True)


if __name__=='__main__':
    main()
